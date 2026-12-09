// One short, honest sentence about how the questions are made. Used on sign-up, Home and the quiz.
export default function AiNotice({ children }) {
  return (
    <p className="ai-notice">
      <span className="ai-mark" aria-hidden="true">AI</span>
      <span>
        {children || 'Quiz questions are written by AI (Google Gemini). They can be wrong, so check anything surprising against your class notes.'}
      </span>
    </p>
  );
}
