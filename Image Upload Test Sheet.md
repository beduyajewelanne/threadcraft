# Image Upload Test Sheet

## Setup

1. Start ThreadCraft with `npm start` and open the site from the server URL.
2. Sign in with the development demo account: `customer@gmail.com` / `customer1`.
3. Use small, valid JPG and PNG image files for positive tests.

## Test cases

| ID | Test | Expected result | Pass |
| --- | --- | --- | --- |
| IMG-01 | Upload a valid `.jpg` image | Upload succeeds; preview loads from `/api/images/<id>` | [ ] |
| IMG-02 | Upload a valid `.jpeg` image | Upload succeeds and is stored as a normalized `.jpg` | [ ] |
| IMG-03 | Upload a valid `.png` image | Upload succeeds; preview loads from `/api/images/<id>` | [ ] |
| IMG-04 | Upload a script or text file renamed to `.jpg` | Upload is rejected; no file is saved | [ ] |
| IMG-05 | Upload valid image bytes renamed to `.php` or `.txt` | Upload is rejected; no file is saved | [ ] |
| IMG-06 | Upload SVG, including one renamed to `.png` | Upload is rejected; no SVG is stored or served | [ ] |
| IMG-07 | Send JPG bytes with a PNG MIME type or PNG bytes with a JPG MIME type | Upload is rejected based on the detected image format | [ ] |
| IMG-08 | Upload a corrupt or empty image | Upload is rejected with a validation message | [ ] |
| IMG-09 | Upload a file larger than 2 MB | Upload is rejected with the size limit message | [ ] |
| IMG-10 | Upload without a logged-in session | Request returns HTTP 401 | [ ] |
| IMG-11 | Log in as another account and request the first account's image URL | Request returns HTTP 404 | [ ] |
| IMG-12 | Request an image URL while logged out | Request returns HTTP 401 | [ ] |
| IMG-13 | Upload the same image more than once | Each upload has a different random ID and stored filename | [ ] |
| IMG-14 | Request the upload directory or a stored file through static URLs | Uploaded content is not publicly served | [ ] |

## Results

- Tester:
- Date:
- Build / commit:
- Notes:
