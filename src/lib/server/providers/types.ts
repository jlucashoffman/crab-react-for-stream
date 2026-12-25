export interface ChatMessage {
	id: string;
	platform: string;
	channel: string;
	username: string;
	content: string;
	timestamp: string;
}

export interface ProviderStatus {
	state: 'connecting' | 'connected' | 'reconnecting' | 'error';
	platform: string;
	channel: string;
	message?: string;
}

export interface ChatStreamHandlers {
	onMessage: (msg: ChatMessage) => void;
	onStatus?: (status: ProviderStatus) => void;
}

export interface ChatProvider {
	readonly platform: string;
	connect(channel: string, handlers: ChatStreamHandlers): Promise<() => void>;
}
