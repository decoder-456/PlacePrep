import { formatRelative } from '../utils/formatDate';

const MessageBubble = ({ message, isOwn, onDelete }) => {
  return (
    <div className={`msg-row ${isOwn ? 'msg-row--own' : 'msg-row--other'}`}>
      <div className={`msg-wrap ${isOwn ? 'msg-wrap--own' : 'msg-wrap--other'}`}>
        <div className={`msg-bubble ${isOwn ? 'msg-bubble--own' : 'msg-bubble--other'}`}>
          {message.content.split('\n').map((line, i, arr) => (
            <span key={i}>
              {line}
              {i < arr.length - 1 && <br />}
            </span>
          ))}
        </div>
        <div className="msg-meta">
          <span className="msg-time">{formatRelative(message.createdAt)}</span>
          {isOwn && (
            <span className={`msg-status ${message.isRead ? 'msg-status--read' : ''}`}>
              {message.isRead ? '✓✓' : '✓'}
            </span>
          )}
          {isOwn && (
            <button className="msg-delete-btn" onClick={onDelete} title="Delete message">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
