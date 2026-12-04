export {
  extractShoppingIntent,
  getLatestUserMessage,
  parseShoppingIntent,
  type AssistantServiceOptions,
} from "./shopping-assistant.intent";
export {
  mapAssistantProducts,
  retrieveAssistantProducts,
  type AssistantProduct,
  type AssistantProductDeps,
  type AssistantProductDoc,
  type AssistantProductRepository,
  type AssistantSearchHit,
  type RetrievedAssistantProducts,
} from "./shopping-assistant.retrieval";
export {
  createProviderStreamParser,
  streamAssistantReply,
  type ProviderStreamParser,
  type StreamAssistantReplyOptions,
} from "./shopping-assistant.stream";
