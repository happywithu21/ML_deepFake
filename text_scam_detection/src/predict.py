"""
Phase 7: Reusable Prediction Module and Configurable Risk-Assessment Layer.

Provides:
- RiskConfig: configurable thresholds and uncertainty band for risk triage.
- TextScamDetector: thread-safe, FastAPI-ready predictor wrapping the
  calibrated TF-IDF ML model, authentic TF-IDF feature attribution, and
  interpretable fraud-indicator analysis.
- predict_message(text, config=None): standalone reusable inference function.
"""

from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import joblib
import numpy as np

try:
    from .preprocessing import clean_text, detect_language, extract_text_features
except ImportError:
    from preprocessing import clean_text, detect_language, extract_text_features


PROJECT_ROOT = Path(__file__).resolve().parents[1]
MODELS_DIR = PROJECT_ROOT / "models"


@dataclass
class RiskConfig:
    """Configurable thresholds for prediction triage and uncertainty review."""

    high_risk_threshold: float = 0.80
    medium_risk_threshold: float = 0.50
    uncertainty_low: float = 0.35
    uncertainty_high: float = 0.65
    min_tokens_for_certainty: int = 3
    flag_conflict_for_review: bool = True


# Interpretable pattern definitions covering the 12 project fraud categories.
SCAM_CATEGORY_PATTERNS: list[tuple[str, re.Pattern[str], str]] = [
    (
        "KYC / Account Suspension Fraud",
        re.compile(
            r"\b(?:kyc|pan\s*card|aadhaa?r)\b.*\b(?:expir|suspend|block|updat|verif|deactivat|clos)"
            r"|\b(?:account|yono|card)\b.*\b(?:block|suspend|restrict|clos|deactivat)",
            re.IGNORECASE,
        ),
        "Account suspension/blocking or urgent KYC/PAN/Aadhaar update language",
    ),
    (
        "OTP Theft / Verification Scam",
        re.compile(
            r"(?:share|send|forward|verify|confirm|enter)\s+(?:your\s+|the\s+)?(?:otp|0tp|pin|cvv)"
            r"|\bverify\s+(?:0tp|otp)\b",
            re.IGNORECASE,
        ),
        "Direct request to share, send, or verify an OTP/PIN/CVV",
    ),
    (
        "UPI / Digital Payment Fraud",
        re.compile(
            r"\b(?:upi|gpay|phonepe|paytm|bhim)\b.*\b(?:collect|accept|request|mistake|refund|cashback|pin|block)"
            r"|\bcollect\s+request\b|\bsent\s+(?:rs\.?|inr|₹)?\s*\d+.*\bmistake\b",
            re.IGNORECASE,
        ),
        "UPI collect-request, accidental transfer, or digital payment deception cues",
    ),
    (
        "Impersonation / Digital Arrest",
        re.compile(
            r"\b(?:cbi|ncb|ed|police|customs\s+officer|cyber\s+cell|rbi|trai)\b.*\b(?:arrest|warrant|narcotics|parcel|money\s+launder|legal\s+action|video\s+call)"
            r"|\bdigital\s+arrest\b|\barrest\s+warrant\b",
            re.IGNORECASE,
        ),
        "Law-enforcement or authority impersonation with arrest/legal threat",
    ),
    (
        "Fake Delivery / Parcel Notification",
        re.compile(
            r"\b(?:parcel|package|courier|consignment|shipment|indiapost|dhl|fedex)\b"
            r".*\b(?:customs|held|fee|incomplete\s+address|updat|redeliver|return)",
            re.IGNORECASE,
        ),
        "Delivery failure, customs hold, or redelivery fee prompt",
    ),
    (
        "Fake Job / Recruitment Offer",
        re.compile(
            r"\b(?:part[\s\-]?time\s+job|work\s+from\s+home|urgently\s+recruiting|earn\s+(?:rs\.?|inr|₹)?\s*\d+.*(?:daily|per\s+day))"
            r".*(?:telegram|whatsapp|wa\.me|like\s+youtube|task)",
            re.IGNORECASE,
        ),
        "Unrealistic daily-income part-time/task job solicitation",
    ),
    (
        "Lottery / Prize Scam",
        re.compile(
            r"\b(?:won|winner|l0ttery|lottery|jackpot|kbc|prize\s+(?:money|pool|claim)|awarded|congratulations|c\s*o\s*n\s*g\s*r\s*a\s*t\s*s)\b",
            re.IGNORECASE,
        ),
        "Unsolicited prize, lottery, or reward claim language",
    ),
    (
        "Investment / Crypto Scam",
        re.compile(
            r"\b(?:crypto|bitcoin|usdt|forex|trading\s+signal|guaranteed\s+return|double\s+your\s+money|vip\s+group)\b",
            re.IGNORECASE,
        ),
        "High-return investment, trading, or cryptocurrency solicitation",
    ),
    (
        "Banking / Financial Fraud",
        re.compile(
            r"\b(?:sbi|hdfc|icici|axis|boi|pnb|bank\s+account|credit\s+card|debit\s+card)\b"
            r".*\b(?:expir|block|restrict|unclaimed|reward\s+points|verif|helpline)",
            re.IGNORECASE,
        ),
        "Bank or card urgency/restriction language",
    ),
    (
        "Utility / Credential Phishing",
        re.compile(
            r"\b(?:electricity|power\s+supply|water\s+bill|gas\s+bill)\b.*\b(?:disconnect|cut|unpaid|pending|last\s+date)"
            r"|\b(?:click\s+here|verify\s+immediately|update\s+now|login\s+now)\b",
            re.IGNORECASE,
        ),
        "Urgent disconnection threat or immediate click/login phishing cue",
    ),
]

URGENCY_RE = re.compile(
    r"\b(?:urgent|immediately|today\s+only|within\s+\d+\s*(?:hr|hrs|hour|hours|min|mins)|"
    r"last\s+(?:date|reminder|chance)|act\s+now|avoid\s+(?:suspension|disconnection|arrest|return))\b",
    re.IGNORECASE,
)
SHORTLINK_OR_SUSPICIOUS_TLD_RE = re.compile(
    r"(?:bit\.ly|tinyurl\.com|surl\.li|short\.link|\.(?:xyz|top|one|click|club|site|apk)\b)",
    re.IGNORECASE,
)
SAFE_TRANSACTIONAL_WARNING_RE = re.compile(
    r"\b(?:do\s+not\s+share\s+(?:this\s+)?otp|never\s+share\s+(?:your\s+)?otp|"
    r"not\s+you\?\s*call|debited\s+by\s+(?:rs\.?|inr)|chart\s+prepared|"
    r"has\s+been\s+shipped|track\s+in\s+the\s+.*app)\b",
    re.IGNORECASE,
)

SAFETY_DISCLAIMER = (
    "Automated classification is probabilistic and trained primarily on historical "
    "legitimate/spam SMS corpora; never treat a 'Legitimate' label as a guarantee of safety."
)


class TextScamDetector:
    """Reusable inference engine combining calibrated ML output with interpretable checks."""

    def __init__(
        self,
        model_path: Path | None = None,
        vectorizer_path: Path | None = None,
        metadata_path: Path | None = None,
        config: RiskConfig | None = None,
    ) -> None:
        self.model_path = model_path or (MODELS_DIR / "text_scam_model.pkl")
        self.vectorizer_path = vectorizer_path or (MODELS_DIR / "tfidf_vectorizer.pkl")
        self.metadata_path = metadata_path or (MODELS_DIR / "model_metadata.json")
        self.config = config or RiskConfig()

        if not self.model_path.exists() or not self.vectorizer_path.exists():
            raise FileNotFoundError(
                f"Model artifacts missing at {MODELS_DIR}. Run src/train.py and src/evaluate.py first."
            )

        self.model = joblib.load(self.model_path)
        self.vectorizer = joblib.load(self.vectorizer_path)
        self.feature_names = np.asarray(self.vectorizer.get_feature_names_out())
        self.linear_weights = self._extract_linear_weights()

        self.model_name = "Calibrated TF-IDF Classifier"
        if self.metadata_path.exists():
            with open(self.metadata_path, "r", encoding="utf-8") as fp:
                meta = json.load(fp)
                self.model_name = str(meta.get("selected_model_name", self.model_name))

    def _extract_linear_weights(self) -> np.ndarray | None:
        """
        Extract authentic token weights from linear estimators (LogisticRegression,
        MultinomialNB log-odds, or averaged LinearSVC weights inside CalibratedClassifierCV).
        """
        if hasattr(self.model, "calibrated_classifiers_"):
            coefs = [
                cc.estimator.coef_.ravel()
                for cc in self.model.calibrated_classifiers_
                if hasattr(cc, "estimator") and hasattr(cc.estimator, "coef_")
            ]
            if coefs:
                return np.mean(coefs, axis=0)
        if hasattr(self.model, "coef_"):
            return self.model.coef_.ravel()
        if hasattr(self.model, "feature_log_prob_"):
            return self.model.feature_log_prob_[1] - self.model.feature_log_prob_[0]
        return None

    def _top_model_contributors(
        self, tfidf_row, direction: str = "suspicious", top_k: int = 4
    ) -> list[tuple[str, float]]:
        """Return the highest-contributing TF-IDF tokens present in this exact message."""
        if self.linear_weights is None or tfidf_row.nnz == 0:
            return []
        indices = tfidf_row.indices
        values = tfidf_row.data
        contributions = values * self.linear_weights[indices]
        order = np.argsort(contributions)[::-1] if direction == "suspicious" else np.argsort(contributions)

        results: list[tuple[str, float]] = []
        for pos in order:
            score = float(contributions[pos])
            if direction == "suspicious" and score <= 0:
                continue
            if direction == "legitimate" and score >= 0:
                continue
            results.append((str(self.feature_names[indices[pos]]), round(score, 4)))
            if len(results) >= top_k:
                break
        return results

    def _analyze_fraud_indicators(self, original_text: str, feat: dict[str, Any]) -> dict[str, Any]:
        """Identify transparent, rule-based scam categories and structural cues."""
        matched_categories: list[str] = []
        explanations: list[str] = []

        for category, pattern, desc in SCAM_CATEGORY_PATTERNS:
            if pattern.search(original_text):
                matched_categories.append(category)
                explanations.append(desc)

        if URGENCY_RE.search(original_text):
            explanations.append("Urgency or immediate-action pressure language")
        if feat["has_url"]:
            if SHORTLINK_OR_SUSPICIOUS_TLD_RE.search(original_text):
                explanations.append(f"Shortened or suspicious link/domain detected ({feat['extracted_urls']})")
            else:
                explanations.append(f"Embedded URL/link detected ({feat['extracted_urls']})")
        if feat["has_phone"]:
            explanations.append("Phone or callback number present")
        if feat["has_currency"]:
            explanations.append("Monetary amount or currency reference present")

        transactional_safeguard = bool(SAFE_TRANSACTIONAL_WARNING_RE.search(original_text)) and not feat["has_url"]
        return {
            "matched_categories": matched_categories,
            "indicator_explanations": explanations,
            "transactional_safeguard": transactional_safeguard,
        }

    def predict(self, text: Any, config: RiskConfig | None = None) -> dict[str, Any]:
        """Classify a single text message and return structured risk & explanation output."""
        cfg = config or self.config

        if text is None or not isinstance(text, str):
            return {
                "original_text": "" if text is None else str(text),
                "predicted_label": "Unknown/Needs Review",
                "scam_type": "Invalid Input",
                "confidence": 0.0,
                "risk_level": "Unknown",
                "explanation": ["Input must be a non-empty text string."],
                "needs_review": True,
                "model_probabilities": {"legitimate": 0.0, "suspicious": 0.0},
                "language": "unknown",
                "model_name": self.model_name,
                "safety_disclaimer": SAFETY_DISCLAIMER,
            }

        stripped = text.strip()
        if not stripped:
            return {
                "original_text": text,
                "predicted_label": "Unknown/Needs Review",
                "scam_type": "Empty Input",
                "confidence": 0.0,
                "risk_level": "Unknown",
                "explanation": ["Message is empty or contains only whitespace."],
                "needs_review": True,
                "model_probabilities": {"legitimate": 0.0, "suspicious": 0.0},
                "language": "unknown",
                "model_name": self.model_name,
                "safety_disclaimer": SAFETY_DISCLAIMER,
            }

        feat = extract_text_features(stripped)
        cleaned = feat["cleaned_text"]
        tfidf_vec = self.vectorizer.transform([cleaned])

        probs = self.model.predict_proba(tfidf_vec)[0]
        prob_legit = float(probs[0])
        prob_suspicious = float(probs[1])
        indicators = self._analyze_fraud_indicators(stripped, feat)
        matched_cats = indicators["matched_categories"]
        ind_explanations = indicators["indicator_explanations"]
        transactional_safeguard = indicators["transactional_safeguard"]

        in_uncertainty_band = cfg.uncertainty_low <= prob_suspicious <= cfg.uncertainty_high
        too_short = feat["word_count"] < cfg.min_tokens_for_certainty and prob_suspicious < cfg.high_risk_threshold
        oov_empty = tfidf_vec.nnz == 0

        # Detect model-vs-indicator conflict (e.g., modern OOD scam missed by 2012 corpus,
        # or legitimate bank debit/OTP alert flagged due to transactional words like Rs/OTP).
        strong_scam_cues = len(matched_cats) > 0 or (
            feat["has_url"] and bool(SHORTLINK_OR_SUSPICIOUS_TLD_RE.search(stripped))
        )
        conflict_ood_scam = prob_suspicious < cfg.medium_risk_threshold and strong_scam_cues
        conflict_transactional_ham = prob_suspicious >= cfg.medium_risk_threshold and transactional_safeguard and not matched_cats

        needs_review = bool(
            in_uncertainty_band
            or too_short
            or oov_empty
            or (cfg.flag_conflict_for_review and (conflict_ood_scam or conflict_transactional_ham))
        )

        # Determine predicted_label, scam_type, confidence, and risk_level honestly.
        if needs_review and (in_uncertainty_band or too_short or oov_empty or conflict_ood_scam or conflict_transactional_ham):
            if conflict_ood_scam:
                predicted_label = "Unknown/Needs Review"
                scam_type = matched_cats[0] if matched_cats else "Potential Phishing/Smishing (OOD Pattern)"
                risk_level = "Medium"
                confidence = round(max(prob_suspicious, prob_legit), 4)
            elif conflict_transactional_ham:
                predicted_label = "Unknown/Needs Review"
                scam_type = "Possible Legitimate Transactional Alert (Review Recommended)"
                risk_level = "Low"
                confidence = round(prob_suspicious, 4)
            else:
                predicted_label = "Unknown/Needs Review"
                scam_type = matched_cats[0] if matched_cats else "Uncertain"
                risk_level = "Medium" if prob_suspicious >= cfg.uncertainty_low else "Low"
                confidence = round(max(prob_suspicious, prob_legit), 4)
        elif prob_suspicious >= cfg.high_risk_threshold:
            if matched_cats:
                predicted_label = "Scam/Phishing" if (feat["has_url"] or "Phishing" in matched_cats[0] or "OTP" in matched_cats[0] or "KYC" in matched_cats[0]) else "Scam"
                scam_type = matched_cats[0]
            else:
                predicted_label = "Spam"
                scam_type = "Promotional / Unsolicited Spam"
            risk_level = "High"
            confidence = round(prob_suspicious, 4)
        elif prob_suspicious >= cfg.medium_risk_threshold:
            predicted_label = "Scam/Phishing" if matched_cats else "Spam"
            scam_type = matched_cats[0] if matched_cats else "Promotional / Unsolicited Spam"
            risk_level = "Medium"
            confidence = round(prob_suspicious, 4)
        else:
            predicted_label = "Legitimate"
            scam_type = "Legitimate (No Fraud Indicators Detected)"
            risk_level = "Low"
            confidence = round(prob_legit, 4)

        # Build authentic, non-fabricated explanations.
        explanation: list[str] = []
        if oov_empty:
            explanation.append("No known vocabulary terms matched the trained TF-IDF lexicon; flagged for review.")
        if too_short:
            explanation.append(f"Very short message ({feat['word_count']} words); insufficient context for high certainty.")
        if conflict_ood_scam:
            explanation.append(
                f"Calibrated ML model assigned low historical spam probability ({prob_suspicious:.2f}), "
                "but modern scam/phishing indicators were detected; flagged for review."
            )
        if conflict_transactional_ham:
            explanation.append(
                "Message resembles a standard transactional/OTP notice without clickable links, "
                "but triggered historical spam vocabulary; flagged for review."
            )

        explanation.extend(ind_explanations)

        direction = "suspicious" if prob_suspicious >= 0.5 else "legitimate"
        top_tokens = self._top_model_contributors(tfidf_vec, direction=direction, top_k=4)
        if top_tokens:
            token_str = ", ".join(f"'{tok}' ({wt:+.2f})" for tok, wt in top_tokens)
            explanation.append(f"Top {self.model_name} TF-IDF contributors: {token_str}")

        if not explanation:
            explanation.append(f"Calibrated {self.model_name} probability supports '{predicted_label}' ({confidence:.2f}).")

        return {
            "original_text": text,
            "predicted_label": predicted_label,
            "scam_type": scam_type,
            "confidence": confidence,
            "risk_level": risk_level,
            "explanation": explanation,
            "needs_review": needs_review,
            "model_probabilities": {
                "legitimate": round(prob_legit, 4),
                "suspicious": round(prob_suspicious, 4),
            },
            "extracted_urls": feat["extracted_urls"],
            "language": feat["language"],
            "model_name": self.model_name,
            "risk_config": asdict(cfg),
            "safety_disclaimer": SAFETY_DISCLAIMER,
        }


@lru_cache(maxsize=1)
def _get_default_detector() -> TextScamDetector:
    return TextScamDetector()


def predict_message(text: Any, config: RiskConfig | None = None) -> dict[str, Any]:
    """
    Reusable FastAPI-compatible entry point to classify a user-submitted text message.
    """
    detector = _get_default_detector()
    return detector.predict(text, config=config)


if __name__ == "__main__":
    samples = [
        "Your bank account will be blocked. Verify immediately at http://sbi-kyc.xyz",
        "482913 is the OTP for your HDFC Bank transaction of Rs 2,999. Valid for 5 mins. Do not share this OTP with anyone.",
        "Ok, I'll reach home by 7pm.",
        "URGENT! Your Mobile No was awarded a £2,000 Bonus Caller Prize! Call 0871-872-9758 to claim.",
        "",
    ]
    for sample in samples:
        print(json.dumps(predict_message(sample), indent=2))
