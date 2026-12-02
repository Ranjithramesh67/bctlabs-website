"use client";

import { useEffect, useRef, useState } from "react";

import { AdminSection } from "@/components/admin/ui";

type ChatUser = {
  id: number;
  firstName: string;
  phone: string;
  roleNames: string;
};

type ChatItem = {
  user_id: number;
  user_role: string;
  name: string;
  phone: string | null;
  profile_image_url: string;
  unread_count: number;
  last_message_time: string | null;
};

type MessageItem = {
  side: string;
  message: string | null;
  type: string | null;
  file_url: string | null;
  created_at: string;
  sender_image_url: string;
  user_image: string;
};

/** PHP `ucwords()`. */
function ucwords(value: string): string {
  return value.replace(/\b\w/g, (char) => char.toUpperCase());
}

function initials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return `${first}${last}`.toUpperCase();
}

export function ChatClient({ user }: { user: ChatUser | null }) {
  const activeUserId = user?.id ?? null;

  const [chatList, setChatList] = useState<ChatItem[]>([]);
  const [search, setSearch] = useState("");
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [messageInput, setMessageInput] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [modalImage, setModalImage] = useState<string | null>(null);

  const initialLoad = useRef(true);
  const chatMessagesRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const response = await fetch("/admin/get-chat-list", {
          cache: "no-store",
        });
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as {
          status?: boolean;
          chat_list?: ChatItem[];
        };
        if (active && data.status) {
          setChatList(data.chat_list ?? []);
        }
      } catch {
        // Keep the last known list on transient errors.
      }
    };

    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (activeUserId === null) {
      return;
    }
    let active = true;

    const load = async () => {
      try {
        const response = await fetch(
          `/admin/get-message?user_id=${activeUserId}`,
          { cache: "no-store" },
        );
        if (!response.ok) {
          return;
        }
        const data = (await response.json()) as {
          status?: boolean;
          messages?: MessageItem[];
        };
        if (active && data.status) {
          setMessages(data.messages ?? []);
        }
      } catch {
        // Keep the last known messages on transient errors.
      }
    };

    void load();
    const timer = setInterval(() => void load(), 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [activeUserId]);

  useEffect(() => {
    const container = chatMessagesRef.current;
    if (initialLoad.current && container) {
      container.scrollTop = container.scrollHeight;
      initialLoad.current = false;
    }
  }, [messages]);

  const query = search.trim().toLowerCase();
  const visibleChatList = query
    ? chatList.filter((item) => item.name.toLowerCase().includes(query))
    : chatList;

  const selectChat = (id: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("user_id", String(id));
    window.location.assign(url.toString());
  };

  const handleImageChange = (file: File | null) => {
    setImageFile(file);
    if (!file) {
      setImagePreview(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setImagePreview(
        typeof event.target?.result === "string" ? event.target.result : null,
      );
    };
    reader.readAsDataURL(file);
  };

  const sendMessage = async () => {
    const message = messageInput.trim();
    if (!message && !imageFile) {
      return;
    }

    const formData = new FormData();
    formData.append("type", imageFile ? "image" : "text");
    formData.append("message", message);
    formData.append("user_id", String(activeUserId ?? ""));
    if (imageFile) {
      formData.append("file", imageFile);
    }

    await fetch("/admin/send-admin-message", {
      method: "POST",
      body: formData,
    });

    setMessageInput("");
    setImageFile(null);
    setImagePreview(null);
    if (imageInputRef.current) {
      imageInputRef.current.value = "";
    }
  };

  const renderAvatar = (src: string, label: string, className = "") => (
    <span className={`a-chat-avatar ${className}`.trim()}>
      {src ? <img src={src} alt="" /> : <span>{initials(label)}</span>}
    </span>
  );

  return (
    <>
      <style>{`
        .a-chat {
          display: grid;
          grid-template-columns: minmax(260px, 320px) minmax(0, 1fr);
          gap: 18px;
          height: calc(100vh - 230px);
          min-height: 540px;
        }
        .a-chat-sidebar,
        .a-chat-panel {
          background: var(--a-surface);
          border: 1px solid var(--a-border);
          border-radius: var(--a-radius);
          box-shadow: var(--a-shadow);
          display: flex;
          flex-direction: column;
          min-height: 0;
          overflow: hidden;
        }
        .a-chat-search {
          align-items: center;
          border-bottom: 1px solid var(--a-border);
          display: flex;
          gap: 10px;
          padding: 14px 16px;
        }
        .a-chat-search i {
          color: var(--a-muted);
          font-size: 13px;
        }
        .a-chat-search .form-control {
          background: var(--a-canvas);
          border: 1px solid transparent;
          border-radius: 999px;
          font-size: 13px;
          height: 38px;
          padding: 0 14px;
        }
        .a-chat-search .form-control:focus {
          background: #fff;
          border-color: var(--a-primary-100);
          box-shadow: 0 0 0 3px var(--a-primary-50);
        }
        .a-chat-contacts {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 8px;
        }
        .a-chat-contacts ul {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .a-chat-contact {
          align-items: center;
          border-radius: 12px;
          cursor: pointer;
          display: flex;
          gap: 12px;
          padding: 10px 12px;
          transition: background 0.15s ease;
        }
        .a-chat-contact:hover {
          background: var(--a-canvas);
        }
        .a-chat-contact.is-active {
          background: var(--a-primary-50);
        }
        .a-chat-contact .a-chat-avatar {
          flex: 0 0 auto;
          height: 40px;
          width: 40px;
        }
        .a-chat-contact-body {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .a-chat-contact-body strong {
          color: var(--a-text);
          font-size: 13px;
          font-weight: 600;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .a-chat-contact-body span {
          color: var(--a-muted);
          font-size: 11.5px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .a-chat-unread {
          background: var(--a-accent);
          border-radius: 999px;
          color: #fff;
          font-size: 10.5px;
          font-weight: 700;
          margin-left: auto;
          min-width: 20px;
          padding: 2px 6px;
          text-align: center;
        }
        .a-chat-avatar {
          align-items: center;
          background: var(--a-primary-50);
          border-radius: 50%;
          color: var(--a-primary);
          display: inline-flex;
          font-size: 12px;
          font-weight: 700;
          height: 32px;
          justify-content: center;
          overflow: hidden;
          width: 32px;
        }
        .a-chat-avatar img {
          height: 100%;
          object-fit: cover;
          width: 100%;
        }
        .a-chat-panel-head {
          align-items: center;
          border-bottom: 1px solid var(--a-border);
          display: flex;
          gap: 12px;
          padding: 14px 20px;
        }
        .a-chat-panel-head .a-chat-avatar {
          height: 42px;
          width: 42px;
        }
        .a-chat-panel-head h2 {
          font-size: 15px;
          font-weight: 700;
          margin: 0;
        }
        .a-chat-panel-head p {
          color: var(--a-muted);
          font-size: 12px;
          margin: 0;
        }
        .a-chat-messages {
          background: linear-gradient(180deg, #fbfaff 0%, #ffffff 100%);
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 20px;
        }
        .a-msg {
          align-items: flex-end;
          display: flex;
          gap: 8px;
          margin-bottom: 14px;
        }
        .a-msg.is-mine {
          justify-content: flex-end;
        }
        .a-msg .a-chat-avatar {
          height: 28px;
          width: 28px;
        }
        .a-msg-bubble {
          border-radius: 14px;
          display: flex;
          flex-direction: column;
          font-size: 13px;
          gap: 4px;
          max-width: min(70%, 560px);
          padding: 10px 14px;
          word-break: break-word;
        }
        .a-msg.is-theirs .a-msg-bubble {
          background: #fff;
          border: 1px solid var(--a-border);
          border-bottom-left-radius: 4px;
          color: var(--a-text);
        }
        .a-msg.is-mine .a-msg-bubble {
          background: var(--a-primary);
          border-bottom-right-radius: 4px;
          color: #fff;
        }
        .a-msg-bubble time {
          font-size: 10.5px;
          opacity: 0.65;
        }
        .a-msg-image {
          background: none;
          border: 0;
          padding: 0;
        }
        .a-msg-image img {
          border-radius: 10px;
          display: block;
          height: auto;
          max-width: 100%;
          width: 180px;
        }
        .a-chat-composer {
          border-top: 1px solid var(--a-border);
          padding: 12px 16px 14px;
        }
        .a-chat-composer-row {
          display: flex;
          gap: 10px;
        }
        .a-chat-composer textarea {
          background: var(--a-canvas);
          border: 1px solid transparent;
          border-radius: 12px;
          flex: 1;
          font-size: 13px;
          min-height: 44px;
          padding: 11px 14px;
          resize: none;
        }
        .a-chat-composer textarea:focus {
          background: #fff;
          border-color: var(--a-primary-100);
          box-shadow: 0 0 0 3px var(--a-primary-50);
          outline: 0;
        }
        .a-chat-attach,
        .a-chat-send {
          align-items: center;
          border: 0;
          border-radius: 12px;
          display: inline-flex;
          font-weight: 600;
          gap: 7px;
          justify-content: center;
          padding: 0 16px;
        }
        .a-chat-attach {
          background: var(--a-canvas);
          color: var(--a-muted);
          font-size: 15px;
        }
        .a-chat-attach:hover {
          background: var(--a-primary-50);
          color: var(--a-primary);
        }
        .a-chat-send {
          background: var(--a-primary);
          color: #fff;
          font-size: 13px;
        }
        .a-chat-send:hover {
          background: var(--a-primary-600);
        }
        .a-chat-empty-state {
          align-items: center;
          display: flex;
          flex: 1;
          flex-direction: column;
          justify-content: center;
          padding: 40px 24px;
          text-align: center;
        }
        .a-chat-empty-icon {
          align-items: center;
          background: var(--a-primary-50);
          border-radius: 50%;
          color: var(--a-primary);
          display: flex;
          font-size: 34px;
          height: 92px;
          justify-content: center;
          margin-bottom: 18px;
          width: 92px;
        }
        .a-chat-empty-state h3 {
          font-size: 17px;
          font-weight: 700;
          margin: 0 0 6px;
        }
        .a-chat-empty-state p {
          color: var(--a-muted);
          font-size: 13px;
          margin: 0;
        }
        .a-chat-list-empty {
          color: var(--a-muted);
          font-size: 12.5px;
          padding: 24px 16px;
          text-align: center;
        }
        @media (max-width: 991px) {
          .a-chat {
            height: auto;
            grid-template-columns: 1fr;
          }
          .a-chat-sidebar {
            max-height: 340px;
          }
          .a-chat-panel {
            min-height: 520px;
          }
        }
      `}</style>

      <AdminSection
        title="Support Chat"
        subtitle="Send and receive messages from your members, drivers and customers."
      >
        <div className="a-chat">
          <aside className="a-chat-sidebar">
            <div className="a-chat-search">
              <i className="fa fa-search" aria-hidden="true"></i>
              <input
                type="text"
                id="chatSearch"
                className="form-control"
                placeholder="Search conversations..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="a-chat-contacts" id="DLAB_W_Contacts_Body">
              <ul id="chatList">
                {visibleChatList.map((item) => {
                  const isActive =
                    activeUserId !== null &&
                    String(activeUserId) === String(item.user_id);
                  return (
                    <li
                      className={`a-chat-contact ${
                        isActive ? "is-active" : ""
                      }`.trim()}
                      data-user-id={item.user_id}
                      key={item.user_id}
                      onClick={() => selectChat(item.user_id)}
                    >
                      {renderAvatar(item.profile_image_url, item.name)}
                      <div className="a-chat-contact-body">
                        <strong>{item.name}</strong>
                        <span>{item.phone || item.user_role}</span>
                      </div>
                      {item.unread_count > 0 ? (
                        <span className="a-chat-unread">
                          {item.unread_count}
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
              {visibleChatList.length === 0 ? (
                <p className="a-chat-list-empty">
                  {query ? "No matching conversations." : "No conversations yet."}
                </p>
              ) : null}
            </div>
          </aside>

          <section className="a-chat-panel">
            {user ? (
              <>
                <header className="a-chat-panel-head">
                  {renderAvatar("", ucwords(user.firstName))}
                  <div>
                    <h2>{ucwords(user.firstName)}</h2>
                    <p>
                      {user.phone}
                      {user.roleNames ? ` · ${user.roleNames}` : ""}
                    </p>
                  </div>
                </header>

                <div
                  className="a-chat-messages"
                  id="chatMessages"
                  ref={chatMessagesRef}
                >
                  {messages.map((message, index) => {
                    const mine = message.side === "right";
                    const body =
                      message.type === "image" && message.file_url ? (
                        <button
                          type="button"
                          className="a-msg-image"
                          onClick={() => setModalImage(message.file_url)}
                        >
                          <img src={message.file_url} alt="Image attachment" />
                        </button>
                      ) : (
                        <span>{message.message}</span>
                      );

                    return (
                      <div
                        className={`a-msg ${mine ? "is-mine" : "is-theirs"}`}
                        key={index}
                      >
                        {!mine
                          ? renderAvatar(message.sender_image_url, "Support")
                          : null}
                        <div className="a-msg-bubble">
                          {body}
                          <time>{message.created_at}</time>
                        </div>
                        {mine
                          ? renderAvatar(message.sender_image_url, "You")
                          : null}
                      </div>
                    );
                  })}
                </div>

                <footer className="a-chat-composer">
                  <div className="a-chat-composer-row">
                    <input
                      type="file"
                      id="imageInput"
                      ref={imageInputRef}
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={(event) =>
                        handleImageChange(event.target.files?.[0] ?? null)
                      }
                    />
                    <button
                      type="button"
                      className="a-chat-attach"
                      id="pickImageBtn"
                      aria-label="Attach an image"
                      onClick={() => imageInputRef.current?.click()}
                    >
                      <i className="fa fa-paperclip"></i>
                    </button>
                    <textarea
                      id="messageInput"
                      placeholder="Type your message..."
                      value={messageInput}
                      onChange={(event) => setMessageInput(event.target.value)}
                    ></textarea>
                    <input
                      type="hidden"
                      id="userId"
                      value={String(user.id)}
                      readOnly
                    />
                    <button
                      type="button"
                      className="a-chat-send"
                      id="sendMessageBtn"
                      onClick={() => void sendMessage()}
                    >
                      <i className="fa fa-location-arrow"></i> Send
                    </button>
                  </div>

                  {imagePreview ? (
                    <div className="image-preview-container mt-2">
                      <img
                        id="imagePreview"
                        src={imagePreview}
                        alt="Image preview"
                        className="img-thumbnail"
                        style={{ maxWidth: 150, maxHeight: 150 }}
                      />
                    </div>
                  ) : null}
                </footer>
              </>
            ) : (
              <div className="a-chat-empty-state">
                <div className="a-chat-empty-icon">
                  <i className="fa fa-comments" aria-hidden="true"></i>
                </div>
                <h3>Select a conversation</h3>
                <p>
                  Pick a member from the list to read and reply to their
                  messages.
                </p>
              </div>
            )}
          </section>
        </div>
      </AdminSection>

      <div
        className={`modal fade${modalImage ? " show d-block" : ""}`}
        id="imageModal"
        tabIndex={-1}
        role="dialog"
        style={modalImage ? { background: "rgba(0,0,0,0.5)" } : undefined}
      >
        <div className="modal-dialog">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title" id="imageModalLabel">
                Image Preview
              </h5>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setModalImage(null)}
              ></button>
            </div>
            <div className="modal-body" style={{ height: 400, overflowY: "auto" }}>
              {modalImage ? (
                <img
                  src={modalImage}
                  id="modalImage"
                  alt="Image Preview"
                  className="img-fluid"
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
