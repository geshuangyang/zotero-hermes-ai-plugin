// 杨梅 Zotero 插件 - 类型定义

/** Bridge query: Zotero → Hermes */
export interface BridgeQuery {
  id: string;
  timestamp: string;
  paper: PaperContext;
  selected_text?: string;
  annotations?: Annotation[];
  question: string;
  history?: ChatMessage[];
}

/** Bridge reply: Hermes → Zotero */
export interface BridgeReply {
  id: string;
  query_id: string;
  timestamp: string;
  answer: string;
  knowledge_saved: string[];
  related_memories: string[];
}

/** Bridge progress: Hermes → Zotero (updated during processing) */
export interface BridgeProgress {
  status: string;
  thinking?: string;
  partial_answer?: string;
  updated_at: string;
}

/** Callbacks for streaming query progress */
export interface QueryCallbacks {
  onProgress?: (progress: BridgeProgress) => void;
  onPartialAnswer?: (text: string) => void;
  onComplete?: (reply: BridgeReply) => void;
  onError?: (message: string) => void;
}

/** Paper metadata context */
export interface PaperContext {
  title: string;
  authors: string;
  year: string;
  abstract: string;
  key: string;
  libraryID: number;
  url: string;
}

/** PDF annotation */
export interface Annotation {
  type: string;
  text: string;
  color: string;
  comment?: string;
}

/** Chat message in conversation history */
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  thinking?: string;
  ts?: string;
}

/** Session state for a paper */
export interface PaperSession {
  paperKey: string;
  messages: ChatMessage[];
  knowledgeSaved: string[];
}
