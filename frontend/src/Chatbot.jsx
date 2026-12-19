import { useState } from "react";
import { sendChatMessage } from "./api";
import "./Chatbot.css";

function Chatbot({ reports = [] }) {
  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState("English");
  const [reportId, setReportId] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleSend = async (e) => {
    e.preventDefault();

    if (!question.trim()) return;

    const userQuestion = question;

    setMessages((prev) => [
      ...prev,
      { role: "user", text: userQuestion },
    ]);

    setQuestion("");
    setLoading(true);

    try {
      const data = await sendChatMessage(
        userQuestion,
        reportId,
        language
      );

      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: data.answer },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            error.response?.data?.detail ||
            "Sorry, something went wrong. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chatbot-container">
      <div className="chatbot-header">
        <h2>AI Health Assistant</h2>
        <p>Ask questions and understand your health reports.</p>
      </div>

      <div className="chatbot-settings">
        <label>Select Language:</label>
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
        >
          <option value="English">English</option>
          <option value="Telugu">Telugu</option>
        </select>

        <label>Select Medical Report:</label>
        <select
          value={reportId}
          onChange={(e) => setReportId(e.target.value)}
        >
          <option value="">General Health Question</option>

          {reports.map((report) => (
            <option
              key={report.report_id}
              value={report.report_id}
            >
              {report.report_name}
            </option>
          ))}
        </select>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <div className="chat-welcome">
            Hello! I'm your AI Health Assistant.
            <br />
            How can I help you today?
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={index}
            className={`chat-message ${message.role}`}
          >
            {message.text}
          </div>
        ))}

        {loading && (
          <div className="chat-message assistant">
            Thinking...
          </div>
        )}
      </div>

      <form className="chat-input-form" onSubmit={handleSend}>
        <input
          type="text"
          placeholder="Ask your health question..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={loading}
        />

        <button type="submit" disabled={loading || !question.trim()}>
          Send
        </button>
      </form>

      <p className="chat-disclaimer">
        AI-generated information is for educational purposes only.
        It does not replace professional medical advice.
      </p>
    </div>
  );
}

export default Chatbot;