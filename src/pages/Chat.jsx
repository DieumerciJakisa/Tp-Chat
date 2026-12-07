import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  CheckCheck,
  CircleHelp,
  Download,
  Eye,
  FileText,
  KeyRound,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Smile,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { createSocket } from '../services/socket';

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('');
}

function formatTime(value) {
  if (!value) return '';
  const date = new Date(String(value).includes('T') ? value : `${String(value).replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatFileSize(size = 0) {
  if (size < 1024) return `${size} o`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} Ko`;
  return `${(size / (1024 * 1024)).toFixed(1)} Mo`;
}

const emojiGroups = [
  { name: 'Visages', icon: '😀', emojis: [['😀', 'sourire'], ['😃', 'grand sourire'], ['😄', 'rire'], ['😁', 'content'], ['😆', 'rire fort'], ['😅', 'soulagement'], ['😂', 'rire aux larmes'], ['🤣', 'mort de rire'], ['🥹', 'ému'], ['😊', 'heureux'], ['😇', 'ange'], ['🙂', 'sourire léger'], ['🙃', 'retourné'], ['😉', 'clin d’œil'], ['😍', 'amour'], ['🥰', 'amoureux'], ['😘', 'bisou'], ['😋', 'miam'], ['😎', 'cool'], ['🤔', 'réflexion'], ['🤗', 'câlin'], ['😭', 'pleurer'], ['😡', 'colère'], ['🤯', 'choqué']] },
  { name: 'Gestes', icon: '👋', emojis: [['👋', 'salut'], ['🤚', 'main levée'], ['✋', 'stop'], ['👌', 'ok'], ['🤌', 'doigts pincés'], ['✌️', 'victoire'], ['🤞', 'chance'], ['🤟', 'je t’aime'], ['🤘', 'rock'], ['🤙', 'appelle-moi'], ['👈', 'gauche'], ['👉', 'droite'], ['👆', 'haut'], ['👇', 'bas'], ['☝️', 'index levé'], ['👍', 'pouce en haut'], ['👎', 'pouce en bas'], ['👏', 'applaudir'], ['🙌', 'célébrer'], ['🙏', 'merci'], ['💪', 'force'], ['🫶', 'cœur avec les mains']] },
  { name: 'Cœurs', icon: '❤️', emojis: [['❤️', 'cœur rouge'], ['🧡', 'cœur orange'], ['💛', 'cœur jaune'], ['💚', 'cœur vert'], ['💙', 'cœur bleu'], ['💜', 'cœur violet'], ['🖤', 'cœur noir'], ['🤍', 'cœur blanc'], ['💔', 'cœur brisé'], ['💕', 'deux cœurs'], ['💞', 'cœurs tournants'], ['💖', 'cœur brillant'], ['💘', 'cœur flèche'], ['💝', 'cœur cadeau'], ['💟', 'décoration cœur']] },
  { name: 'Nature', icon: '🌿', emojis: [['🐶', 'chien'], ['🐱', 'chat'], ['🐭', 'souris'], ['🐼', 'panda'], ['🦁', 'lion'], ['🐸', 'grenouille'], ['🦋', 'papillon'], ['🐢', 'tortue'], ['🌸', 'fleur rose'], ['🌹', 'rose'], ['🌻', 'tournesol'], ['🌴', 'palmier'], ['🌿', 'plante'], ['🍀', 'trèfle'], ['🌞', 'soleil'], ['🌈', 'arc-en-ciel'], ['⚡', 'éclair'], ['🔥', 'feu'], ['⭐', 'étoile'], ['🌙', 'lune']] },
  { name: 'Nourriture', icon: '🍕', emojis: [['🍎', 'pomme'], ['🍉', 'pastèque'], ['🍇', 'raisins'], ['🍓', 'fraise'], ['🍒', 'cerises'], ['🥑', 'avocat'], ['🍕', 'pizza'], ['🍔', 'burger'], ['🍟', 'frites'], ['🌮', 'taco'], ['🍿', 'popcorn'], ['🍩', 'donut'], ['🎂', 'gâteau'], ['🍫', 'chocolat'], ['☕', 'café'], ['🧃', 'jus'], ['🍺', 'bière'], ['🍷', 'vin']] },
  { name: 'Activités', icon: '⚽', emojis: [['⚽', 'football'], ['🏀', 'basket'], ['🏈', 'football américain'], ['🎾', 'tennis'], ['🏐', 'volley'], ['🎮', 'jeu vidéo'], ['🎲', 'dé'], ['🎯', 'cible'], ['🎨', 'art'], ['🎤', 'micro'], ['🎧', 'écouteurs'], ['🎸', 'guitare'], ['🏆', 'trophée'], ['🥇', 'médaille'], ['🎉', 'fête'], ['🎁', 'cadeau']] },
  { name: 'Objets', icon: '💡', emojis: [['💡', 'ampoule'], ['📱', 'téléphone'], ['💻', 'ordinateur'], ['⌚', 'montre'], ['📷', 'appareil photo'], ['🔋', 'batterie'], ['💰', 'argent'], ['💎', 'diamant'], ['🔑', 'clé'], ['🧸', 'ours en peluche'], ['📚', 'livres'], ['✏️', 'crayon'], ['✉️', 'enveloppe'], ['📌', 'épingle'], ['🔔', 'cloche'], ['🚀', 'fusée']] },
];
const maxAttachmentSize = 10 * 1024 * 1024;
const inlineImageTypes = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
const inlineVideoTypes = new Set(['video/mp4', 'video/webm']);
const inlineAudioTypes = new Set(['audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm']);

function attachmentPreviewKind(mimeType) {
  if (inlineImageTypes.has(mimeType)) return 'image';
  if (mimeType === 'application/pdf') return 'pdf';
  if (inlineVideoTypes.has(mimeType)) return 'video';
  if (inlineAudioTypes.has(mimeType)) return 'audio';
  if (mimeType === 'text/plain' || mimeType === 'text/csv') return 'text';
  return 'unsupported';
}

function InlineImagePreview({ attachment, conversationId, onOpen }) {
  const previewRef = useRef(null);
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    const node = previewRef.current;
    if (!node) return undefined;

    let active = true;
    let objectUrl;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      api.downloadAttachment(conversationId, attachment.id, true).then((blob) => {
        const url = URL.createObjectURL(blob);
        if (active) {
          objectUrl = url;
          setPreviewUrl(url);
        } else {
          URL.revokeObjectURL(url);
        }
      }).catch(() => {});
    }, { rootMargin: '160px' });
    observer.observe(node);

    return () => {
      active = false;
      observer.disconnect();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment.id, conversationId]);

  return (
    <button
      ref={previewRef}
      type="button"
      className="attachment-image-preview"
      onClick={onOpen}
      aria-label={`Aperçu de ${attachment.name}`}
    >
      {previewUrl
        ? <img src={previewUrl} alt={attachment.name} />
        : <span className="attachment-image-placeholder"><Eye size={19} /><span>Afficher l’aperçu</span></span>}
    </button>
  );
}

function formatPresence(value) {
  if (!value) return 'Hors ligne';
  const date = new Date(String(value).includes('T') ? value : `${String(value).replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return 'Hors ligne';
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return date.toDateString() === new Date().toDateString()
    ? `Vu aujourd’hui à ${time}`
    : `Vu le ${date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })} à ${time}`;
}

function upsertMessage(current, message) {
  const pendingIndex = message.clientMessageId
    ? current.findIndex((item) => item.clientMessageId === message.clientMessageId)
    : -1;
  if (pendingIndex >= 0) {
    const next = [...current];
    next[pendingIndex] = message;
    return next;
  }
  return current.some((item) => item.id === message.id) ? current : [...current, message];
}

const deliveryStatusOrder = { sending: 0, sent: 1, delivered: 2, read: 3 };

function MessageReceipt({ message }) {
  const status = message.pending
    ? 'sending'
    : message.deliveryStatus || (message.isRead ? 'read' : 'sent');
  const labels = { sending: 'Envoi en cours', sent: 'Envoyé', delivered: 'Reçu', read: 'Lu' };
  return (
    <span className={`message-receipt receipt-${status}`} title={labels[status]} aria-label={labels[status]}>
      {status === 'sending' ? '…' : status === 'sent' ? <Check size={14} /> : <CheckCheck size={15} />}
    </span>
  );
}

function messagePreview(message) {
  if (message.attachment) return `Fichier : ${message.attachment.name}`;
  return message.content;
}

function updateConversationTyping(current, conversationId, userId, isTyping) {
  const conversationKey = String(conversationId);
  const currentUsers = current[conversationKey] || [];
  const isAlreadyTyping = currentUsers.includes(userId);
  if (isTyping && isAlreadyTyping) return current;
  if (!isTyping && !isAlreadyTyping) return current;

  const users = isTyping
    ? [...currentUsers, userId]
    : currentUsers.filter((id) => id !== userId);
  const next = { ...current };
  if (users.length) next[conversationKey] = users;
  else delete next[conversationKey];
  return next;
}

function Avatar({ name, online = false, size = 'regular' }) {
  return (
    <span className={`avatar avatar-${size}`}>
      {initials(name)}
      {online && <span className="online-dot" title="En ligne" />}
    </span>
  );
}

function EmptyConversation() {
  return (
    <div className="empty-conversation">
      <div className="empty-illustration">
        <span className="empty-sun" />
        <div className="empty-card"><MessageCircle size={38} strokeWidth={1.5} /></div>
        <span className="empty-star">✦</span>
        <span className="empty-dot" />
      </div>
      <h2>Une conversation commence ici.</h2>
      <p>Choisissez un contact pour lui envoyer un petit message.</p>
    </div>
  );
}

export default function Chat({ user, onLogout, onSessionInvalid, onUserUpdated }) {
  const [conversations, setConversations] = useState([]);
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [view, setView] = useState('chats');
  const [query, setQuery] = useState('');
  const [messageText, setMessageText] = useState('');
  const [typingByConversation, setTypingByConversation] = useState({});
  const [uploadingFile, setUploadingFile] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [contactInfoOpen, setContactInfoOpen] = useState(false);
  const [previewingAttachment, setPreviewingAttachment] = useState(null);
  const [attachmentPreviewAsset, setAttachmentPreviewAsset] = useState(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [emojiSearch, setEmojiSearch] = useState('');
  const [emojiCategory, setEmojiCategory] = useState(emojiGroups[0].name);
  const [notice, setNotice] = useState('');
  const [onlineIds, setOnlineIds] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem(`convo-sound-${user.id}`) !== 'false');
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => localStorage.getItem(`convo-notifications-${user.id}`) === 'true');
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [profileName, setProfileName] = useState(user.username);
  const [profileBio, setProfileBio] = useState(user.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const socketRef = useRef(null);
  const confirmedClientMessageIdsRef = useRef(new Set());
  const selectedRef = useRef(null);
  const messagesEndRef = useRef(null);
  const messageInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const emojiSearchRef = useRef(null);
  const chatMenuRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchRef = useRef(query);
  const noticeTimerRef = useRef(null);
  const localTypingRef = useRef(false);
  const typingTimeoutRef = useRef(null);
  const remoteTypingTimeoutsRef = useRef(new Map());
  const soundEnabledRef = useRef(soundEnabled);
  const notificationsEnabledRef = useRef(notificationsEnabled);
  const sessionInvalidRef = useRef(false);

  const showNotice = useCallback((message) => {
    setNotice(message);
    window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 3200);
  }, []);

  useEffect(() => () => window.clearTimeout(noticeTimerRef.current), []);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    localStorage.setItem(`convo-sound-${user.id}`, String(soundEnabled));
  }, [soundEnabled, user.id]);

  useEffect(() => {
    notificationsEnabledRef.current = notificationsEnabled;
    localStorage.setItem(`convo-notifications-${user.id}`, String(notificationsEnabled));
  }, [notificationsEnabled, user.id]);

  useEffect(() => {
    selectedRef.current = selected?.id || null;
  }, [selected]);

  const stopLocalTyping = useCallback((conversationId = selectedRef.current) => {
    window.clearTimeout(typingTimeoutRef.current);
    if (conversationId && localTypingRef.current) {
      socketRef.current?.emit('typing_stop', { conversationId });
    }
    localTypingRef.current = false;
  }, []);

  function playMessageSound() {
    if (!soundEnabledRef.current || !window.AudioContext) return;
    const audio = new window.AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.16);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.16);
    oscillator.onended = () => audio.close();
  }

  function notifyMessage(message) {
    if (!notificationsEnabledRef.current || document.visibilityState === 'visible'
      || !('Notification' in window) || Notification.permission !== 'granted') return;
    const notification = new Notification(message.senderUsername || 'Nouveau message', {
      body: message.content,
      icon: '/favicon.svg',
      tag: `conversation-${message.conversationId}`,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  }

  const invalidateSession = useCallback((reason) => {
    if (sessionInvalidRef.current) return;
    sessionInvalidRef.current = true;
    socketRef.current?.disconnect();
    const messages = {
      account_deleted: 'Votre compte a été supprimé. Vous avez été déconnecté.',
      database_unavailable: 'La base de données a été supprimée ou est indisponible. Vous avez été déconnecté.',
      credentials_changed: 'Vos identifiants ont changé. Reconnectez-vous.',
    };
    onSessionInvalid(messages[reason] || 'Votre session n’est plus valide. Reconnectez-vous.');
  }, [onSessionInvalid]);

  useEffect(() => {
    let active = true;
    let checking = false;
    async function checkSession() {
      if (checking || !active) return;
      checking = true;
      try {
        const { user: currentUser } = await api.me();
        if (!active) return;
        if (!currentUser) {
          invalidateSession('account_deleted');
          return;
        }
        onUserUpdated(currentUser);
      } catch (error) {
        if (!active) return;
        if ([401, 404].includes(error.status)) {
          invalidateSession('account_deleted');
        } else if (error.status === 503) {
          invalidateSession('database_unavailable');
        } else if (error.status === 0) {
          showNotice('Connexion au serveur perdue. Reconnexion en cours…');
        }
      } finally {
        checking = false;
      }
    }
    const interval = window.setInterval(checkSession, 5000);
    window.addEventListener('focus', checkSession);
    checkSession();
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', checkSession);
    };
  }, [invalidateSession, onUserUpdated, showNotice]);

  useEffect(() => () => {
    stopLocalTyping();
    for (const timeout of remoteTypingTimeoutsRef.current.values()) window.clearTimeout(timeout);
  }, [stopLocalTyping]);

  useEffect(() => {
    if (!emojiPickerOpen) return undefined;
    emojiSearchRef.current?.focus();
    function closeOnOutsideClick(event) {
      if (!emojiPickerRef.current?.contains(event.target)) setEmojiPickerOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setEmojiPickerOpen(false);
    }
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [emojiPickerOpen]);

  useEffect(() => {
    if (!chatMenuOpen) return undefined;
    function closeMenu(event) {
      if (!chatMenuRef.current?.contains(event.target)) setChatMenuOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setChatMenuOpen(false);
    }
    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [chatMenuOpen]);

  useEffect(() => {
    if (!helpOpen && !contactInfoOpen && !previewingAttachment) return undefined;
    function closeOnEscape(event) {
      if (event.key !== 'Escape') return;
      setHelpOpen(false);
      setContactInfoOpen(false);
      setPreviewingAttachment(null);
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [helpOpen, contactInfoOpen, previewingAttachment]);

  useEffect(() => {
    if (!previewingAttachment) return undefined;
    let active = true;
    let objectUrl;
    const previewKey = `${previewingAttachment.conversationId}:${previewingAttachment.attachment.id}`;
    api.downloadAttachment(
      previewingAttachment.conversationId,
      previewingAttachment.attachment.id,
      true,
    ).then((blob) => {
      const url = URL.createObjectURL(blob);
      if (active) {
        objectUrl = url;
        setAttachmentPreviewAsset({ key: previewKey, url });
      } else {
        URL.revokeObjectURL(url);
      }
    }).catch((error) => {
      if (active) showNotice(error.message);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewingAttachment, showNotice]);

  useEffect(() => {
    Promise.all([api.conversations(), api.users()])
      .then(([conversationData, userData]) => {
        setConversations(conversationData.conversations);
        setUsers(userData.users);
      })
      .catch((error) => showNotice(error.message));
  }, [showNotice]);

  useEffect(() => {
    const socket = createSocket();
    socketRef.current = socket;
    socket.on('connect', () => {
      setRealtimeConnected(true);
      setNotice('');
      const conversationId = selectedRef.current;
      if (conversationId) {
        socket.emit('join_conversation', { conversationId }, (result) => {
          if (result?.error) showNotice(result.error);
        });
        if (document.visibilityState === 'visible') socket.emit('message_read', { conversationId });
      }
      api.conversations()
        .then((data) => setConversations(data.conversations))
        .catch((error) => showNotice(error.message));
    });
    socket.on('disconnect', () => setRealtimeConnected(false));
    socket.on('connect_error', () => showNotice('Impossible de joindre le serveur temps réel.'));
    socket.on('conversations_updated', () => {
      api.conversations()
        .then((data) => setConversations(data.conversations))
        .catch((error) => showNotice(error.message));
    });
    socket.on('contacts_updated', () => {
      Promise.all([api.users(searchRef.current), api.conversations()])
        .then(([userData, conversationData]) => {
          setUsers(userData.users);
          setConversations(conversationData.conversations);
          setSelected((current) => {
            if (!current) return current;
            const latest = conversationData.conversations.find((conversation) => conversation.id === current.id);
            return latest || current;
          });
        })
        .catch((error) => showNotice(error.message));
    });
    socket.on('online_users', ({ userIds }) => setOnlineIds(userIds));
    socket.on('user_online', ({ userId }) => {
      setOnlineIds((current) => current.includes(userId) ? current : [...current, userId]);
      setUsers((current) => current.map((contact) => contact.id === userId
        ? { ...contact, lastSeenAt: null }
        : contact));
    });
    socket.on('user_offline', ({ userId, lastSeenAt }) => {
      setOnlineIds((current) => current.filter((id) => id !== userId));
      setUsers((current) => current.map((contact) => contact.id === userId
        ? { ...contact, lastSeenAt }
        : contact));
      setSelected((current) => current?.otherUser.id === userId
        ? { ...current, otherUser: { ...current.otherUser, lastSeenAt } }
        : current);
    });
    socket.on('receive_message', (message) => {
      const activeConversation = selectedRef.current === message.conversationId;
      if (message.senderId !== user.id) {
        socket.emit('message_delivered', {
          conversationId: message.conversationId,
          messageId: message.id,
        });
      }
      if (activeConversation) {
        if (message.clientMessageId) confirmedClientMessageIdsRef.current.add(message.clientMessageId);
        setMessages((current) => upsertMessage(current, message));
        if (message.senderId !== user.id && document.visibilityState === 'visible') {
          socket.emit('message_read', { conversationId: message.conversationId });
        }
      }
      if (message.senderId !== user.id) {
        playMessageSound();
        notifyMessage(message);
      }
      setConversations((current) => current.map((conversation) =>
        conversation.id === message.conversationId
          ? {
            ...conversation,
            unreadCount: activeConversation && document.visibilityState === 'visible'
              ? 0
              : (conversation.unreadCount || 0) + (message.senderId === user.id ? 0 : 1),
            lastMessage: { content: messagePreview(message), sentAt: message.sentAt },
          }
          : conversation,
      ).sort((a, b) => new Date(b.lastMessage?.sentAt || b.createdAt) - new Date(a.lastMessage?.sentAt || a.createdAt)));
    });
    socket.on('conversation_read', ({ conversationId, userId: readerId }) => {
      if (readerId !== user.id && conversationId === selectedRef.current) {
        setMessages((current) => current.map((message) => (
          message.senderId === user.id
            ? { ...message, isRead: true, deliveryStatus: 'read' }
            : message
        )));
      }
      if (readerId === user.id) {
        setConversations((current) => current.map((conversation) => (
          conversation.id === conversationId ? { ...conversation, unreadCount: 0 } : conversation
        )));
      }
    });
    socket.on('message_status', ({ conversationId, messageId, status }) => {
      if (conversationId !== selectedRef.current) return;
      setMessages((current) => current.map((message) => {
        if (message.id !== messageId) return message;
        const currentStatus = message.deliveryStatus || (message.isRead ? 'read' : 'sent');
        if ((deliveryStatusOrder[status] || 0) <= (deliveryStatusOrder[currentStatus] || 0)) return message;
        return { ...message, deliveryStatus: status, isRead: status === 'read' || message.isRead };
      }));
    });
    socket.on('user_typing', ({ conversationId, userId }) => {
      if (userId === user.id) return;
      const timeoutKey = `${conversationId}:${userId}`;
      setTypingByConversation((current) => updateConversationTyping(current, conversationId, userId, true));
      window.clearTimeout(remoteTypingTimeoutsRef.current.get(timeoutKey));
      const timeout = window.setTimeout(() => {
        setTypingByConversation((current) => updateConversationTyping(current, conversationId, userId, false));
        remoteTypingTimeoutsRef.current.delete(timeoutKey);
      }, 5000);
      remoteTypingTimeoutsRef.current.set(timeoutKey, timeout);
    });
    socket.on('user_stop_typing', ({ conversationId, userId }) => {
      const timeoutKey = `${conversationId}:${userId}`;
      window.clearTimeout(remoteTypingTimeoutsRef.current.get(timeoutKey));
      remoteTypingTimeoutsRef.current.delete(timeoutKey);
      setTypingByConversation((current) => updateConversationTyping(current, conversationId, userId, false));
    });
    socket.on('session_revoked', ({ reason }) => invalidateSession(reason));
    return () => {
      socket.disconnect();
      socketRef.current = null;
      setRealtimeConnected(false);
    };
  }, [invalidateSession, showNotice, user.id]);

  useEffect(() => {
    searchRef.current = query;
    const timer = window.setTimeout(() => {
      api.users(query)
        .then((data) => setUsers(data.users))
        .catch((error) => showNotice(error.message));
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query, showNotice]);

  useEffect(() => {
    function focusSearch(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  async function openConversation(conversation) {
    stopLocalTyping();
    setEmojiPickerOpen(false);
    setEmojiSearch('');
    selectedRef.current = conversation.id;
    setSelected(conversation);
    setView('chats');
    setMessages([]);
    setMessagesLoading(true);
    try {
      const data = await api.messages(conversation.id);
      if (selectedRef.current !== conversation.id) return;
      setMessages(data.messages);
      socketRef.current?.emit('join_conversation', { conversationId: conversation.id }, (result) => {
        if (result?.error) showNotice(result.error);
      });
      socketRef.current?.emit('message_read', { conversationId: conversation.id });
    } catch (error) {
      showNotice(error.message);
    } finally {
      if (selectedRef.current === conversation.id) setMessagesLoading(false);
    }
  }

  async function startConversation(otherUser) {
    try {
      const data = await api.conversationWith(otherUser.id);
      const conversation = {
        id: data.conversation.id,
        createdAt: data.conversation.createdAt,
        otherUser: data.conversation.otherUser,
        lastMessage: null,
      };
      setConversations((current) => {
        const existing = current.find((item) => item.id === conversation.id);
        return existing ? current : [conversation, ...current];
      });
      socketRef.current?.emit('conversation_created', { conversationId: conversation.id }, (result) => {
        if (result?.error) showNotice(result.error);
      });
      await openConversation(conversation);
    } catch (error) {
      showNotice(error.message);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    const body = messageText.trim();
    if (!body || !selected || sending || messagesLoading) return;
    if (!socketRef.current?.connected) {
      showNotice('La connexion temps réel est indisponible. Réessayez dans un instant.');
      return;
    }
    const conversationId = selected.id;
    const clientMessageId = window.crypto?.randomUUID?.()
      || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const optimisticMessage = {
      id: `pending-${clientMessageId}`,
      clientMessageId,
      conversationId,
      senderId: user.id,
      senderUsername: user.username,
      content: body,
      sentAt: new Date().toISOString(),
      isRead: false,
      pending: true,
    };
    stopLocalTyping();
    setSending(true);
    setMessageText('');
    setMessages((current) => [...current, optimisticMessage]);
    socketRef.current.timeout(10000).emit('send_message', {
      conversationId,
      content: body,
      clientMessageId,
    }, (timeoutError, result) => {
      const failed = timeoutError || result?.error || !result?.message;
      const alreadyReceived = confirmedClientMessageIdsRef.current.has(clientMessageId);
      confirmedClientMessageIdsRef.current.delete(clientMessageId);
      if (selectedRef.current === conversationId) {
        if (failed && !alreadyReceived) {
          setMessages((current) => current.filter((item) => (
            item.clientMessageId !== clientMessageId || !item.pending
          )));
          setMessageText((current) => current || body);
        } else {
          if (!failed) setMessages((current) => upsertMessage(current, result.message));
        }
      }
      if (failed && !alreadyReceived) {
        showNotice(result?.error || 'Le serveur n’a pas confirmé l’envoi. Vérifiez la connexion puis réessayez.');
      }
      setSending(false);
    });
  }

  async function uploadAttachment(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || !selected) return;
    if (file.size > maxAttachmentSize) {
      showNotice('La taille maximale d’un fichier est de 10 Mo.');
      return;
    }

    const conversationId = selected.id;
    setUploadingFile(true);
    try {
      const { message } = await api.uploadAttachment(conversationId, file);
      if (selectedRef.current === conversationId) {
        setMessages((current) => upsertMessage(current, message));
      }
    } catch (error) {
      showNotice(error.message);
    } finally {
      setUploadingFile(false);
    }
  }

  async function downloadAttachment(attachment, conversationId) {
    try {
      const file = await api.downloadAttachment(conversationId, attachment.id);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      showNotice(error.message);
    }
  }

  function openAttachmentPreview(attachment, conversationId) {
    setPreviewingAttachment({ attachment, conversationId });
  }

  async function copyContactEmail() {
    setChatMenuOpen(false);
    if (!selected) return;
    const email = selected.otherUser.email
      || users.find((contact) => contact.id === selected.otherUser.id)?.email;
    if (!email) {
      showNotice('Adresse e-mail indisponible.');
      return;
    }
    try {
      await navigator.clipboard.writeText(email);
      showNotice('Adresse e-mail copiée.');
    } catch {
      showNotice(`Adresse e-mail : ${email}`);
    }
  }

  function insertEmoji(emoji) {
    const input = messageInputRef.current;
    const start = input?.selectionStart ?? messageText.length;
    const end = input?.selectionEnd ?? messageText.length;
    const nextText = `${messageText.slice(0, start)}${emoji}${messageText.slice(end)}`;
    updateMessageDraft(nextText);
    setEmojiPickerOpen(false);
    setEmojiSearch('');
    window.requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  function updateMessageDraft(value) {
    setMessageText(value);
    if (!selected || !value.trim()) {
      stopLocalTyping();
      return;
    }
    if (!localTypingRef.current) {
      socketRef.current?.emit('typing_start', { conversationId: selected.id });
      localTypingRef.current = true;
    }
    window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => stopLocalTyping(selected.id), 1400);
  }

  async function saveProfile(event) {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const { user: updatedUser } = await api.updateProfile({ username: profileName, bio: profileBio });
      onUserUpdated({
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        avatar: updatedUser.avatar,
        bio: updatedUser.bio || '',
        createdAt: updatedUser.createdAt,
      });
      setEditingProfile(false);
      showNotice('Profil mis à jour.');
    } catch (error) {
      showNotice(error.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function logout() {
    try {
      await api.logout();
    } catch {
      showNotice('La session locale a été fermée, mais le serveur n’a pas confirmé la déconnexion.');
    }
    socketRef.current?.disconnect();
    onLogout();
  }

  async function savePassword(event) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      showNotice('La confirmation du nouveau mot de passe ne correspond pas.');
      return;
    }
    setSavingPassword(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      socketRef.current?.disconnect();
      socketRef.current?.connect();
      showNotice('Mot de passe modifié. Les autres sessions ont été déconnectées.');
    } catch (error) {
      showNotice(error.message);
    } finally {
      setSavingPassword(false);
    }
  }

  async function removeAccount(event) {
    event.preventDefault();
    if (deleteConfirmation !== 'SUPPRIMER') {
      showNotice('Saisissez SUPPRIMER pour confirmer la suppression du compte.');
      return;
    }
    setDeleting(true);
    try {
      await api.deleteAccount(deletePassword);
      invalidateSession('account_deleted');
    } catch (error) {
      showNotice(error.message);
      setDeleting(false);
    }
  }

  async function toggleNotifications() {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      return;
    }
    if (!('Notification' in window)) {
      showNotice('Les notifications du navigateur ne sont pas prises en charge.');
      return;
    }
    const permission = Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
    if (permission !== 'granted') {
      showNotice('Autorisez les notifications dans votre navigateur pour les activer.');
      return;
    }
    setNotificationsEnabled(true);
  }

  const filteredUsers = users.filter((contact) =>
    `${contact.username} ${contact.email}`.toLowerCase().includes(query.toLowerCase()),
  );
  const visibleEmojis = emojiSearch.trim()
    ? emojiGroups.flatMap((group) => group.emojis)
      .filter(([, label]) => label.includes(emojiSearch.trim().toLowerCase()))
    : emojiGroups.find((group) => group.name === emojiCategory)?.emojis || [];
  const attachmentPreview = previewingAttachment
    ? attachmentPreviewKind(previewingAttachment.attachment.mimeType)
    : null;
  const previewKey = previewingAttachment
    ? `${previewingAttachment.conversationId}:${previewingAttachment.attachment.id}`
    : '';
  const attachmentPreviewUrl = attachmentPreviewAsset?.key === previewKey
    ? attachmentPreviewAsset.url
    : '';
  const profileView = view === 'profile';
  const settingsView = view === 'settings';
  const mobileDetail = profileView || settingsView || Boolean(selected && view === 'chats');
  const totalUnread = conversations.reduce((total, conversation) => total + (conversation.unreadCount || 0), 0);
  const sortedUsers = [...filteredUsers].sort((a, b) => {
    const first = conversations.find((conversation) => conversation.otherUser.id === a.id);
    const second = conversations.find((conversation) => conversation.otherUser.id === b.id);
    if (first && second) {
      const firstDate = first.lastMessage?.sentAt || first.createdAt;
      const secondDate = second.lastMessage?.sentAt || second.createdAt;
      return new Date(secondDate) - new Date(firstDate);
    }
    if (first) return -1;
    if (second) return 1;
    return a.username.localeCompare(b.username, 'fr');
  });

  return (
    <main className={`app-shell ${mobileDetail ? 'mobile-detail' : ''}`}>
      <nav className="nav-rail" aria-label="Navigation principale">
        <div className="brand rail-brand" aria-label="TP - CHAT">
          <span className="brand-mark"><MessageCircle size={20} fill="currentColor" /></span>
        </div>
        <div className="rail-divider" />
        <button className={`rail-button ${view === 'chats' ? 'active' : ''}`} onClick={() => setView('chats')} aria-label="Messages" title="Messages">
          <MessageCircle size={20} />
          {totalUnread > 0
            ? <span className="rail-badge">{totalUnread > 99 ? '99+' : totalUnread}</span>
            : <span className="rail-indicator" />}
        </button>
        <button className={`rail-button ${view === 'contacts' ? 'active' : ''}`} onClick={() => setView('contacts')} aria-label="Contacts" title="Contacts">
          <UsersRound size={20} />
        </button>
        <div className="rail-spacer" />
        <button className={`rail-button ${profileView ? 'active' : ''}`} onClick={() => setView('profile')} aria-label="Mon profil" title="Mon profil">
          <UserRound size={20} />
        </button>
        <button className={`rail-button ${settingsView ? 'active' : ''}`} onClick={() => setView('settings')} aria-label="Paramètres" title="Paramètres">
          <Settings size={19} />
        </button>
        <button className="rail-button rail-logout" onClick={logout} title="Se déconnecter" aria-label="Se déconnecter">
          <LogOut size={18} />
        </button>
      </nav>

      <section className={`sidebar ${profileView || settingsView ? 'sidebar-profile' : ''}`}>
        <div className="sidebar-heading">
          <div>
            <span className="eyebrow">{view === 'contacts' ? 'VOTRE CERCLE' : profileView ? 'ESPACE PERSONNEL' : settingsView ? 'PRÉFÉRENCES' : 'VOTRE ESPACE'}</span>
            <h1>{view === 'contacts' ? 'Contacts' : profileView ? 'Mon profil' : settingsView ? 'Paramètres' : 'Messages'}</h1>
          </div>
          {!profileView && !settingsView && (
            <button className="icon-button soft-button" aria-label="Nouveau message" onClick={() => setView('contacts')}>
              <Plus size={19} />
            </button>
          )}
        </div>

        {profileView ? (
          <div className="profile-sidebar-card">
            <Avatar name={user.username} size="large" />
            <strong>{user.username}</strong>
            <span>{user.email}</span>
            <p>{user.bio || 'Ajoutez une petite présentation à votre profil.'}</p>
            <button className="outline-button" onClick={() => {
              setProfileName(user.username);
              setEditingProfile(true);
            }}><Pencil size={15} /> Modifier le profil</button>
            <div className="profile-card-divider" />
            <button className="logout-row" onClick={logout}><LogOut size={17} /> Se déconnecter</button>
          </div>
        ) : settingsView ? (
          <div className="settings-sidebar-card">
            <Avatar name={user.username} size="large" />
            <strong>{user.username}</strong>
            <span>{user.email}</span>
            <div className="profile-card-divider" />
            <button className="outline-button" onClick={() => setView('profile')}><UserRound size={15} /> Voir mon profil</button>
            <button className="logout-row" onClick={logout}><LogOut size={17} /> Se déconnecter</button>
          </div>
        ) : (
          <>
            <label className="search-box">
              <Search size={17} />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(event) => {
                  searchRef.current = event.target.value;
                  setQuery(event.target.value);
                }}
                placeholder="Rechercher un contact..."
                aria-label="Rechercher un contact"
              />
              {query && <button type="button" aria-label="Effacer la recherche" onClick={() => setQuery('')}><X size={15} /></button>}
              {!query && <kbd>⌘ K</kbd>}
            </label>
            <div className="sidebar-section-label">
              <span>{query ? 'RÉSULTATS' : view === 'contacts' ? 'TOUS LES CONTACTS' : 'CONTACTS DISPONIBLES'}</span>
              <span className="count-pill">{filteredUsers.length}</span>
            </div>
            <div className="contact-list">
              {sortedUsers.map((contact) => {
                const conversation = conversations.find((item) => item.otherUser.id === contact.id);
                const unreadCount = conversation?.unreadCount || 0;
                const isTyping = Boolean(conversation && typingByConversation[conversation.id]?.length);
                const lastSeenAt = onlineIds.includes(contact.id) ? null : contact.lastSeenAt || conversation?.otherUser.lastSeenAt;
                return (
                  <button
                    key={contact.id}
                    className={`contact-item ${selected?.otherUser.id === contact.id && view === 'chats' ? 'selected' : ''}`}
                    onClick={() => conversation ? openConversation(conversation) : startConversation(contact)}
                  >
                    <Avatar name={contact.username} online={onlineIds.includes(contact.id)} />
                    <span className="contact-copy">
                      <span className="contact-topline">
                        <strong>{contact.username}</strong>
                        {unreadCount > 0
                          ? <span className="unread-pill">{unreadCount > 99 ? '99+' : unreadCount}</span>
                          : <time>{formatTime(conversation?.lastMessage?.sentAt)}</time>}
                      </span>
                      <span className="contact-preview">
                        {isTyping
                          ? <span className="typing-preview">En train d’écrire<span className="typing-dots"><i /><i /><i /></span></span>
                          : conversation?.lastMessage?.content || contact.bio || (onlineIds.includes(contact.id) ? 'En ligne' : formatPresence(lastSeenAt))}
                      </span>
                    </span>
                  </button>
                );
              })}
              {filteredUsers.length === 0 && (
                <div className="empty-contacts">
                  <span className="empty-contact-icon"><UsersRound size={19} /></span>
                  <strong>{query ? 'Aucun résultat' : 'Pas encore de contacts'}</strong>
                  <p>{query ? 'Essayez un autre nom ou e-mail.' : 'Recherchez un contact pour commencer une conversation.'}</p>
                </div>
              )}
            </div>
            <div className="sidebar-bottom">
              <div className={`realtime-status ${realtimeConnected ? 'connected' : ''}`}>
                <span className="realtime-indicator" />
                <span>{realtimeConnected ? 'Échanges en temps réel' : 'Reconnexion en cours…'}</span>
                <span className="realtime-pulse" aria-hidden="true" />
              </div>
            </div>
          </>
        )}
      </section>

      <section className="main-panel">
        {settingsView ? (
          <div className="settings-page">
            <div className="settings-page-heading">
              <span className="eyebrow">GESTION DE VOTRE COMPTE</span>
              <h2>Paramètres</h2>
              <p>Gérez vos notifications, votre sécurité et votre compte.</p>
            </div>
            <section className="settings-card">
              <div className="settings-card-heading">
                <span className="settings-icon"><Bell size={18} /></span>
                <div><h3>Notifications</h3><p>Choisissez comment être averti des nouveaux messages.</p></div>
              </div>
              <button className="setting-row" role="switch" aria-checked={notificationsEnabled} onClick={toggleNotifications}>
                <span><strong>Notifications du navigateur</strong><small>Recevoir une notification quand l’application est en arrière-plan.</small></span>
                <span className={`switch ${notificationsEnabled ? 'on' : ''}`} />
              </button>
              <button className="setting-row" role="switch" aria-checked={soundEnabled} onClick={() => setSoundEnabled((enabled) => !enabled)}>
                <span><strong>Son des nouveaux messages</strong><small>Jouer un son discret à la réception d’un message.</small></span>
                <span className={`switch ${soundEnabled ? 'on' : ''}`} />
              </button>
            </section>
            <section className="settings-card">
              <div className="settings-card-heading">
                <span className="settings-icon"><KeyRound size={18} /></span>
                <div><h3>Sécurité</h3><p>Modifiez votre mot de passe pour protéger vos conversations.</p></div>
              </div>
              <form className="password-form" onSubmit={savePassword}>
                <label>Mot de passe actuel<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
                <label>Nouveau mot de passe<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} maxLength={72} required /></label>
                <label>Confirmer le nouveau mot de passe<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} maxLength={72} required /></label>
                <button className="primary-button" disabled={savingPassword}>{savingPassword ? 'Modification…' : 'Modifier le mot de passe'}</button>
              </form>
            </section>
            <section className="settings-card danger-card">
              <div className="settings-card-heading">
                <span className="settings-icon danger-icon"><Trash2 size={18} /></span>
                <div><h3>Supprimer mon compte</h3><p>Supprime définitivement votre profil et vos conversations. Cette action est irréversible.</p></div>
              </div>
              <button className="danger-button" onClick={() => setDeletingAccount(true)}><Trash2 size={15} /> Supprimer mon compte</button>
            </section>
          </div>
        ) : profileView ? (
          <div className="profile-page">
            <div className="profile-page-top">
              <button className="profile-mobile-back" onClick={() => setView('chats')}><ArrowLeft size={17} /> Retour</button>
              <span className="eyebrow">VOTRE COMPTE</span>
              <span className="profile-status"><span className="online-dot static-dot" /> Compte actif</span>
            </div>
            <div className="profile-cover"><div className="cover-orb orb-a" /><div className="cover-orb orb-b" /><div className="cover-grid" /></div>
            <div className="profile-detail-card">
              <div className="profile-identity">
                <Avatar name={user.username} size="profile" />
                <div><h2>{user.username}</h2><p>{user.email}</p></div>
                <button className="outline-button edit-profile-button" onClick={() => {
                  setProfileName(user.username);
                  setEditingProfile(true);
                }}><Pencil size={15} /> Modifier</button>
              </div>
              <div className="profile-info-grid">
                <div><span className="eyebrow">À PROPOS</span><p>{user.bio || 'Vous n’avez pas encore ajouté de présentation.'}</p></div>
                <div><span className="eyebrow">STATUT</span><p>Membre de TP - CHAT</p></div>
              </div>
              <div className="profile-security">
                <span className="security-icon"><ShieldCheck size={18} /></span>
                <div><strong>Votre compte est protégé</strong><p>Votre mot de passe est chiffré et votre session est sécurisée.</p></div>
                <Check size={17} />
              </div>
            </div>
          </div>
        ) : selected && view === 'chats' ? (
          <div className="chat-view">
            <header className="chat-header">
              <button className="back-button" aria-label="Retour aux contacts" onClick={() => {
                setSelected(null);
                setMessages([]);
              }}><ArrowLeft size={19} /></button>
              <Avatar name={selected.otherUser.username} online={onlineIds.includes(selected.otherUser.id)} />
              <div className="chat-person">
                <strong>{selected.otherUser.username}</strong>
                <span>{typingByConversation[selected.id]?.length
                  ? <span className="typing-preview">En train d’écrire<span className="typing-dots"><i /><i /><i /></span></span>
                  : onlineIds.includes(selected.otherUser.id)
                    ? <><span className="online-dot static-dot" /> En ligne</>
                    : formatPresence(selected.otherUser.lastSeenAt || users.find((contact) => contact.id === selected.otherUser.id)?.lastSeenAt)}</span>
              </div>
              <div className="chat-header-actions">
                <button className="icon-button" aria-label="Aide" title="Aide" onClick={() => setHelpOpen(true)}><CircleHelp size={18} /></button>
                <div className="chat-menu-wrap" ref={chatMenuRef}>
                  <button
                    className="icon-button"
                    aria-label="Options de la discussion"
                    aria-expanded={chatMenuOpen}
                    title="Options de la discussion"
                    onClick={() => setChatMenuOpen((open) => !open)}
                  ><MoreHorizontal size={20} /></button>
                  {chatMenuOpen && (
                    <div className="chat-actions-menu" role="menu">
                      <button type="button" role="menuitem" onClick={() => {
                        setChatMenuOpen(false);
                        setContactInfoOpen(true);
                      }}><UserRound size={16} /> Informations du contact</button>
                      <button type="button" role="menuitem" onClick={copyContactEmail}><FileText size={16} /> Copier l’adresse e-mail</button>
                    </div>
                  )}
                </div>
              </div>
            </header>
            <div className="conversation">
              <div className="date-divider"><span>Aujourd’hui</span></div>
              {messagesLoading ? (
                <div className="conversation-loading"><span className="typing-dots"><i /><i /><i /></span><span>Chargement des messages</span></div>
              ) : messages.length === 0 ? (
                <div className="thread-empty">
                  <Avatar name={selected.otherUser.username} size="large" />
                  <strong>Faites le premier pas.</strong>
                  <span>Envoyez un message à {selected.otherUser.username} pour commencer.</span>
                </div>
              ) : (
                <div className="message-list">
                  {messages.map((message, index) => {
                    const mine = message.senderId === user.id;
                    const grouped = index > 0 && messages[index - 1].senderId === message.senderId;
                    return (
                      <div key={message.id} className={`message-row ${mine ? 'mine' : 'theirs'} ${grouped ? 'grouped' : ''}`}>
                        {!mine && !grouped && <Avatar name={selected.otherUser.username} size="tiny" />}
                        {!mine && grouped && <span className="message-avatar-space" />}
                        <div className="message-content">
                          <div className="message-bubble">
                            {message.attachment && (
                              <>
                                {inlineImageTypes.has(message.attachment.mimeType) && (
                                  <InlineImagePreview
                                    attachment={message.attachment}
                                    conversationId={selected.id}
                                    onOpen={() => openAttachmentPreview(message.attachment, selected.id)}
                                  />
                                )}
                                <button
                                  type="button"
                                  className="attachment-card"
                                  onClick={() => openAttachmentPreview(message.attachment, selected.id)}
                                >
                                  <span className="attachment-icon"><FileText size={18} /></span>
                                  <span className="attachment-details">
                                    <strong title={message.attachment.name}>{message.attachment.name}</strong>
                                    <small>{formatFileSize(message.attachment.size)}</small>
                                  </span>
                                  <Eye size={16} />
                                </button>
                              </>
                            )}
                            {message.content && <span>{message.content}</span>}
                          </div>
                          <div className="message-meta"><time>{formatTime(message.sentAt)}</time>{mine && <MessageReceipt message={message} />}</div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>
            <form className="composer" onSubmit={sendMessage}>
              <input
                ref={fileInputRef}
                className="hidden-file-input"
                type="file"
                onChange={uploadAttachment}
                aria-label="Choisir un fichier à envoyer"
              />
              <div className="composer-input-wrap">
                <button
                  type="button"
                  className="composer-tool"
                  aria-label="Joindre un fichier"
                  title="Joindre un fichier (10 Mo maximum)"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingFile}
                ><Paperclip size={18} /></button>
                <input
                  ref={messageInputRef}
                  value={messageText}
                  onChange={(event) => updateMessageDraft(event.target.value)}
                  placeholder={`Écrivez à ${selected.otherUser.username}...`}
                  maxLength={2000}
                  aria-label="Votre message"
                />
                <button
                  type="button"
                  className={`composer-tool ${emojiPickerOpen ? 'active' : ''}`}
                  aria-label="Choisir un emoji"
                  aria-expanded={emojiPickerOpen}
                  onClick={() => setEmojiPickerOpen((open) => !open)}
                ><Smile size={19} /></button>
                <button className="send-button" type="submit" disabled={!messageText.trim() || sending || messagesLoading} aria-label="Envoyer le message"><Send size={17} /></button>
              </div>
              {emojiPickerOpen && (
                <div className="emoji-picker-popover" ref={emojiPickerRef} role="dialog" aria-label="Sélecteur d’émojis">
                  <label className="emoji-picker-search">
                    <Search size={15} />
                    <input
                      ref={emojiSearchRef}
                      value={emojiSearch}
                      onChange={(event) => setEmojiSearch(event.target.value)}
                      placeholder="Rechercher un emoji"
                      aria-label="Rechercher un emoji"
                    />
                  </label>
                  {!emojiSearch.trim() && (
                    <div className="emoji-picker-categories" role="tablist" aria-label="Catégories d’émojis">
                      {emojiGroups.map((group) => (
                        <button
                          key={group.name}
                          type="button"
                          role="tab"
                          aria-selected={emojiCategory === group.name}
                          aria-label={group.name}
                          title={group.name}
                          onClick={() => setEmojiCategory(group.name)}
                        >{group.icon}</button>
                      ))}
                    </div>
                  )}
                  <div className="emoji-picker-grid">
                    {visibleEmojis.length ? visibleEmojis.map(([emoji, label]) => (
                      <button key={`${emoji}-${label}`} type="button" title={label} aria-label={label} onClick={() => insertEmoji(emoji)}>{emoji}</button>
                    )) : <span className="emoji-picker-empty">Aucun emoji trouvé</span>}
                  </div>
                </div>
              )}
              <div className="composer-hint"><span><kbd>↵</kbd> pour envoyer</span><span>{uploadingFile ? 'Envoi du fichier…' : messageText.length > 0 ? `${messageText.length}/2000` : 'Vos messages sont privés'}</span></div>
            </form>
          </div>
        ) : (
          <EmptyConversation />
        )}
      </section>

      {helpOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setHelpOpen(false);
        }}>
          <section className="profile-modal help-modal" role="dialog" aria-modal="true" aria-labelledby="chat-help-title">
            <div className="modal-heading">
              <div><span className="eyebrow">CENTRE D’AIDE</span><h2 id="chat-help-title">Utiliser cette discussion</h2></div>
              <button type="button" className="icon-button" aria-label="Fermer l’aide" onClick={() => setHelpOpen(false)}><X size={19} /></button>
            </div>
            <ul className="help-list">
              <li><span><kbd>Entrée</kbd></span><span>Envoyer votre message.</span></li>
              <li><span><Smile size={17} /></span><span>Ouvrir le sélecteur d’émojis et en insérer un dans votre texte.</span></li>
              <li><span><Paperclip size={17} /></span><span>Joindre un fichier de 10 Mo maximum. Les images et PDF peuvent être prévisualisés.</span></li>
              <li><span><CheckCheck size={17} /></span><span>Une coche signifie envoyé, deux coches reçu, deux coches bleues lu.</span></li>
            </ul>
            <div className="modal-footer">
              <button type="button" className="primary-button" onClick={() => setHelpOpen(false)}>Compris</button>
            </div>
          </section>
        </div>
      )}
      {contactInfoOpen && selected && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setContactInfoOpen(false);
        }}>
          <section className="profile-modal contact-info-modal" role="dialog" aria-modal="true" aria-labelledby="contact-info-title">
            <div className="modal-heading">
              <div><span className="eyebrow">CONTACT</span><h2 id="contact-info-title">Informations</h2></div>
              <button type="button" className="icon-button" aria-label="Fermer les informations" onClick={() => setContactInfoOpen(false)}><X size={19} /></button>
            </div>
            <div className="contact-info-identity">
              <Avatar name={selected.otherUser.username} size="large" online={onlineIds.includes(selected.otherUser.id)} />
              <div><strong>{selected.otherUser.username}</strong><span>{onlineIds.includes(selected.otherUser.id) ? 'En ligne' : formatPresence(selected.otherUser.lastSeenAt)}</span></div>
            </div>
            <div className="contact-info-field"><span>Adresse e-mail</span><strong>{selected.otherUser.email || users.find((contact) => contact.id === selected.otherUser.id)?.email || 'Non renseignée'}</strong></div>
            <div className="contact-info-field"><span>À propos</span><p>{selected.otherUser.bio || 'Aucune présentation.'}</p></div>
            <div className="modal-footer">
              <button type="button" className="outline-button" onClick={copyContactEmail}><FileText size={15} /> Copier l’adresse</button>
              <button type="button" className="primary-button" onClick={() => setContactInfoOpen(false)}>Fermer</button>
            </div>
          </section>
        </div>
      )}
      {previewingAttachment && (
        <div className="modal-backdrop preview-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setPreviewingAttachment(null);
        }}>
          <section className="preview-modal" role="dialog" aria-modal="true" aria-label={`Aperçu de ${previewingAttachment.attachment.name}`}>
            <header className="preview-modal-header">
              <div><strong>{previewingAttachment.attachment.name}</strong><span>{formatFileSize(previewingAttachment.attachment.size)}</span></div>
              <div className="preview-modal-actions">
                <button type="button" className="outline-button" onClick={() => downloadAttachment(previewingAttachment.attachment, previewingAttachment.conversationId)}><Download size={15} /> Télécharger</button>
                <button type="button" className="icon-button" aria-label="Fermer l’aperçu" onClick={() => setPreviewingAttachment(null)}><X size={19} /></button>
              </div>
            </header>
            <div className="preview-modal-body">
              {!attachmentPreviewUrl ? (
                <div className="preview-loading"><span className="typing-dots"><i /><i /><i /></span><span>Chargement de l’aperçu</span></div>
              ) : attachmentPreview === 'image' ? (
                <img className="preview-image" src={attachmentPreviewUrl} alt={previewingAttachment.attachment.name} />
              ) : attachmentPreview === 'pdf' ? (
                <iframe className="preview-frame" src={attachmentPreviewUrl} title={previewingAttachment.attachment.name} />
              ) : attachmentPreview === 'video' ? (
                <video className="preview-media" src={attachmentPreviewUrl} controls />
              ) : attachmentPreview === 'audio' ? (
                <audio className="preview-audio" src={attachmentPreviewUrl} controls />
              ) : attachmentPreview === 'text' ? (
                <iframe className="preview-frame" src={attachmentPreviewUrl} title={previewingAttachment.attachment.name} sandbox="allow-same-origin" />
              ) : (
                <div className="preview-unavailable">
                  <FileText size={34} />
                  <strong>Aperçu non disponible</strong>
                  <span>Utilise le bouton « Télécharger » pour ouvrir ce type de fichier.</span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}
      {deletingAccount && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !deleting) setDeletingAccount(false);
        }}>
          <form className="profile-modal delete-modal" onSubmit={removeAccount}>
            <div className="modal-heading">
              <div><span className="eyebrow">ACTION IRRÉVERSIBLE</span><h2>Supprimer votre compte ?</h2></div>
              <button type="button" className="icon-button" aria-label="Fermer" onClick={() => setDeletingAccount(false)} disabled={deleting}><X size={19} /></button>
            </div>
            <p className="delete-warning">Votre compte, votre profil et vos conversations seront supprimés définitivement.</p>
            <label>Mot de passe actuel<input type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} required /></label>
            <label>Tapez SUPPRIMER pour confirmer<input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} required /></label>
            <div className="modal-footer">
              <button type="button" className="text-button" onClick={() => setDeletingAccount(false)} disabled={deleting}>Annuler</button>
              <button className="danger-button" disabled={deleting || deleteConfirmation !== 'SUPPRIMER'}>
                {deleting ? 'Suppression…' : 'Supprimer définitivement'}
              </button>
            </div>
          </form>
        </div>
      )}
      {editingProfile && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setEditingProfile(false);
        }}>
          <form className="profile-modal" onSubmit={saveProfile}>
            <div className="modal-heading">
              <div><span className="eyebrow">VOTRE COMPTE</span><h2>Modifier le profil</h2></div>
              <button type="button" className="icon-button" aria-label="Fermer" onClick={() => setEditingProfile(false)}><X size={19} /></button>
            </div>
            <label>Nom affiché<input value={profileName} onChange={(event) => setProfileName(event.target.value)} minLength={2} maxLength={60} required /></label>
            <label>Adresse e-mail<input value={user.email} disabled /></label>
            <label>À propos de vous<textarea value={profileBio} onChange={(event) => setProfileBio(event.target.value)} maxLength={160} rows={3} placeholder="Quelques mots pour vous présenter..." /></label>
            <div className="modal-footer">
              <span>{profileBio.length}/160</span>
              <button type="button" className="text-button" onClick={() => setEditingProfile(false)}>Annuler</button>
              <button className="primary-button" disabled={savingProfile}>{savingProfile ? 'Enregistrement…' : 'Enregistrer'}</button>
            </div>
          </form>
        </div>
      )}
      {notice && (
        <div className="toast" role="status">
          <span className="toast-dot" />{notice}
          <button onClick={() => setNotice('')} aria-label="Fermer"><X size={15} /></button>
        </div>
      )}
    </main>
  );
}
