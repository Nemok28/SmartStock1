# SmartStock — Error Handling

## Standard Error Response Shape
Every error flows through `server/middlewares/errorHandler.ts`:
```json
{
  "success": false,
  "message": "Human-readable error description",
  "code": "VALIDATION_ERROR",
  "errors": [
    { "field": "quantity", "message": "Quantity must be a positive integer." }
  ],
  "error": "Human-readable error description"
}
```
*Note: `error` mirrors `message` for compatibility with `src/api.ts`.*

## Error Codes & HTTP Mapping
- `VALIDATION_ERROR` (`400`) — Invalid payload, types, ranges, or missing required fields
- `UNAUTHORIZED` (`401`) — Missing, expired, or invalid JWT / credentials
- `FORBIDDEN` (`403`) — Role or tenant boundary violation
- `NOT_FOUND` (`404`) — Resource or route not found
- `CONFLICT` (`409`) — Duplicate business/email, insufficient stock, or exhausted capacity slot
- `RATE_LIMITED` (`429`) — Too many requests
- `INTERNAL_ERROR` (`500`) — Unexpected server error (details logged server-side, masked in production)

## Rules
- Controllers never format ad-hoc error payloads; they throw or pass `AppError` to `next(err)`.
- Async route handlers use `asyncHandler` so rejected promises always reach the centralized error middleware.
