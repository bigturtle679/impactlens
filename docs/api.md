# REST API

The development API listens at `http://localhost:5000/api/v1`. Use the Vite proxy at `http://localhost:5173/api/v1` from a browser. Keep the same cookie jar between calls.

| Method | Path                                   | Result                                                                                                          |
| ------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| GET    | /health                                | Storage readiness                                                                                               |
| GET    | /demo.zip                              | Download the bundled example                                                                                    |
| POST   | /analyses                              | Multipart fields repositoryName (trimmed, 1–100 characters) and repository (one ZIP). Returns 201 and data._id. |
| POST   | /analyses/demo                         | Runs the same worker on the example. Returns 201.                                                               |
| GET    | /analyses?page=1&size=15               | Newest first, up to 100 per page. Metadata contains total and expiry.                                           |
| GET    | /analyses/:id                          | Metadata including all edges, diagnostics and runtime statistics                                                |
| GET    | /analyses/:id/graph                    | Files and active edges                                                                                          |
| GET    | /analyses/:id/impact?file=src%2Fapp.ts | Counts, percentage, score, factors and shortest paths in affected[].via                                         |
| GET    | /analyses/:id/cycles                   | Strongly connected groups with example cycle paths                                                              |
| GET    | /analyses/:id/export?format=json       | Download a JSON snapshot                                                                                        |
| DELETE | /analyses/:id                          | Delete the owned record and return 204                                                                          |

Graph, impact and cycles accept `includeTypes=true` or `false`. The default is false. The factors array gives direct, total and circular contributions in order. Success responses use `{success:true,data,meta?}` except for downloads and deletion. Failures use `{success:false,error:{code,message}}`.

Try the API in PowerShell while the server is running.

```powershell
$api = 'http://localhost:5000/api/v1/analyses'
$result = Invoke-RestMethod -Method Post -Uri "$api/demo" -SessionVariable workspace
$id = $result.data._id
Invoke-RestMethod -WebSession $workspace -Uri "$api/$id/impact?file=src%2Fservices%2FpaymentService.ts"
```

Invalid inputs return 400, disallowed origins 403 and inaccessible, expired or missing snapshots 404. Upload limits return 413, unsupported media 415, unusable source 422 and rate limits 429. Internal failures return 500, unavailable storage or workers 503 and timeouts 504. The service limits analysis routes to 150 requests per IP per minute and two concurrent workers per process.
