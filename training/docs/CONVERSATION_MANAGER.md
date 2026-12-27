# Conversation manager

The browser assistant now uses a dedicated conversation-context builder.

## Current behavior

- Keeps the last 100 visible messages in localStorage on the current device.
- Excludes the welcome message from model context.
- Sends the latest user question explicitly.
- Selects recent previous turns newest-first within a bounded character budget.
- Limits individual long messages before adding them to context.
- Uses one consistent system instruction for honesty, language matching and response structure.
- Sends the same recent-turn history format to the optional Python API.
- Uses a request sequence guard so clearing history prevents an older in-flight answer from reappearing.

## Limits

The current context budget is character-based, not token-based. Character counts are only an approximation of model token usage and do not account for the model's exact tokenizer or chat-template overhead.

The current interface still stores one conversation history rather than multiple named conversations. Persistent semantic memory, conversation summaries and cross-session retrieval belong to the knowledge/memory phase.

## Main implementation

- `src/core/conversationManager.ts`: context construction and API history formatting.
- `src/Assistant.tsx`: integration, local history persistence and stale-request guard.
