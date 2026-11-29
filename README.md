# workhardplaygo

試後複習網空白範本（不含任何題目資料）

## 1. 建立你自己的倉庫（請選 Private）

[![Use this template](https://img.shields.io/badge/1-Use_this_template-2ea44f?style=for-the-badge)](https://github.com/iot-superman/workhardplaygo/generate)

上傳的題目會存進倉庫，公開倉庫等於任何人不用登入就看得到。

## 2. 部署到 Render

[![Deploy on Render](https://img.shields.io/badge/2-Deploy_on_Render-5a45ff?style=for-the-badge)](https://dashboard.render.com/blueprint/new)

連接 GitHub（私人倉庫需讓 Render 的 GitHub App 存取），選剛建立的倉庫，填入下列設定後按 Apply。

| 變數 | 說明 |
|---|---|
| `SITE_PASSWORD` | 帳號 `viewer` 的密碼（必填） |
| `UPLOAD_PASSWORD` | 帳號 `uploader` 的密碼，至少 8 碼 |
| `ADMIN_PASSWORD` | 帳號 `admin` 的密碼，至少 10 碼 |
| `GITHUB_TOKEN` | Fine-grained token，只授權你的倉庫，權限 Contents：Read and write |
| `GROQ_API_KEY` | 選填，AI 解題用 |

三組密碼不可相同。`SESSION_SECRET` 會自動產生。

## 3. 開始使用

部署完成後開啟 Render 給的網址，用 `uploader` 登入，按「上傳題庫」新增資料。
