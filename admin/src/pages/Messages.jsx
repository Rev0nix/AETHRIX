import { useEffect, useState } from 'react';
import Topbar from '../components/Topbar';
import { adminService } from '../services/adminService';

export default function Messages() {
  const [messages, setMessages] = useState([]);

  const loadMessages = async () => {
    try {
      const list = await adminService.listMessages();
      setMessages(list || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadMessages();
  }, []);

  const deleteMessage = async (id) => {
    if (!window.confirm('Delete this message?')) return;
    try {
      await adminService.deleteMessage(id);
      loadMessages();
    } catch (err) {
      alert(err.message || 'Could not delete message');
    }
  };

  return (
    <div>
      <Topbar title={`Messages (${messages.length})`} subtitle="Support Inbox" />

      <div className="sym-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="sym-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Message</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((m) => (
                <tr key={m._id}>
                  <td className="font-semibold text-sym-ink whitespace-nowrap">{m.name}</td>
                  <td className="font-mono text-xs text-[#7cc09e]">{m.email}</td>
                  <td className="text-sym-muted max-w-md">{m.message}</td>
                  <td className="font-mono text-xs text-sym-dim whitespace-nowrap">
                    {new Date(m.createdAt).toLocaleDateString('en-IN')}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => deleteMessage(m._id)}
                      className="font-mono text-[10px] uppercase tracking-wider font-bold bg-sym-crimson/80 hover:bg-sym-crimson border border-white/15 px-3 py-1.5 text-sym-ink transition-colors"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {messages.length === 0 && (
          <div className="p-12 text-center font-mono text-xs uppercase tracking-[0.2em] text-sym-muted">
            No customer messages yet.
          </div>
        )}
      </div>
    </div>
  );
}
