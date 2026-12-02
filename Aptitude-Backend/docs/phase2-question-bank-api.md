# Phase 2 Question Bank API

Base URL: `/api`. All question administration and import endpoints require the existing bearer token for an account with the `admin` role. Requests return JSON except file downloads. Question type values are `mcq_single` and `mcq_multiple`; difficulty values are `easy`, `medium`, and `hard`. Category and topic values in API JSON are MongoDB IDs. The question model's existing `status` (`draft`, `published`, `archived`) represents active publication state.

## Question endpoints

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /questions` | Public | List published questions; answer keys and explanations are removed. |
| `GET /questions/:id` | Public | Get one published question without answer key or explanation. |
| `GET /admin/questions` | Admin | Search and filter all questions, including answer keys. |
| `GET /admin/questions/:id` | Admin | Get question details including answer key and explanation. |
| `POST /admin/questions` | Admin | Create a question. |
| `PUT /admin/questions/:id` | Admin | Update a question. |
| `DELETE /admin/questions/:id` | Admin | Delete a question. |

List endpoints accept `category`, `topic`, `difficulty`, `questionType`, `search`, `page`, and `limit`. `search` matches question text and (admin only) company tags. Public page size is capped at 50 and admin page size at 100. A list response is `{ "success": true, "items": [], "pagination": { "page": 1, "limit": 20, "total": 0, "pages": 1 } }`.

Create/update JSON fields: `questionText`, `category`, `topic`, `difficulty`, `questionType`, `options` (`[{"label":"A","text":"..."}]`), `correctAnswer` (option label for single choice or array of labels for multiple choice), `explanation`, `marks`, `negativeMarks`, `tags` (company/exam strings), and `status`. MCQs require at least two non-empty options. Correct answer labels must refer to supplied options; single-choice requires one correct answer and multiple-choice requires two or more. Category/topic must exist, and the topic must belong to the category.

Create returns `201 { "success": true, "data": question }`. Detail/update return `200` with the same envelope. Delete returns `200 { "success": true, "message": "Question deleted." }`.

## Import workflow

1. Download `GET /admin/questions/import/template.xlsx` for an `.xlsx` workbook with `Questions` and `Instructions` worksheets. The marked sample row is ignored during import. Required column names are `questionText`, `category`, `topic`, `difficulty`, `questionType`, `optionA`, `optionB`, `optionC`, `optionD`, `correctAnswer`, `explanation`, `marks`, `negativeMarks`, and `company`. Company tags can be separated with `|`.
2. Upload to `POST /admin/questions/import/preview` as `multipart/form-data` with field `file` (`.xlsx` or `.csv`), or use JSON `{ "csvText": "..." }` for CSV. The file limit is 5 MiB; maximum is 1,000 data rows. Preview parses and validates, and does not save question documents.
3. Confirm with `POST /admin/questions/import/confirm` and JSON `{ "batchId": "<preview batchId>" }`. Confirmation rechecks duplicates and saves eligible rows. Repeating confirmation for a completed batch returns its original report.
4. Download row errors (if any) with `GET /admin/questions/import/:batchId/errors.csv`.

Preview/confirmation data is `{ "success": true, "data": { "batchId": "...", "preview": true, "totalRows": 1, "validRows": 1, "importedRows": 0, "invalidRows": 0, "duplicateRows": 0, "skippedRows": 0, "errors": [], "rowResults": [], "sample": [] } }`. Confirmation reports `preview: false` and imported count. Each error is `{ "row": 2, "field": "topic", "message": "..." }`. Duplicate policy: normalized question text plus category and topic identifies a duplicate; existing questions, duplicates within a file, and duplicate races observed at confirmation are skipped and reported. The legacy `POST /admin/questions/import` endpoint remains for CSV JSON or file uploads; `dryRun: true` previews only and `dryRun: false` validates and commits using the same report format.

## Errors and atomicity

Errors use `{ "success": false, "message": "...", "details": [] }` when structured details are available. Typical status codes are 400 (invalid payload/file), 401 (missing/invalid token), 403 (not admin), 404 (missing question or batch), 409 (database uniqueness conflict), and 413 (upload/row limit). Validation errors identify row, field, and message.

Uploads are held in bounded memory; no client filename is used as a path and no temporary files are written. Preview sessions expire after one hour. The MongoDB connection may be a standalone server, so imports do not depend on transactions: writes are ordered and inserted IDs are removed if a write fails. Import preview and idempotency state is process-local and bounded; run one backend process during an import workflow. Multi-instance deployments should move preview/report state to shared storage before enabling imports across instances.
