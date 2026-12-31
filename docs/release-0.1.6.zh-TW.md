# CustomBot 0.1.6 · Windows x64

[简体中文](release-0.1.6.zh-CN.md) · [繁體中文](release-0.1.6.zh-TW.md) · [English](release-0.1.6.en.md)

[下載 Windows x64 安裝程式](https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/CustomBot-0.1.6-setup.exe) · [使用手冊](custombot-guide.zh-TW.md)

[47 秒示範與圖解](showcase.zh-TW.md) · [播放 47 秒影片](https://cdn.jsdelivr.net/gh/jiangrui06/CustomBot@a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4) · [下載 MP4](https://raw.githubusercontent.com/jiangrui06/CustomBot/a798e9e024fec72fa1a6ad635f50b2a11780a59c/docs/media/group-workspace.mp4)

## 群聊有哪些變化

- 在同一個話題中檢視一則訊息的相關回覆。需要更多細節時，可以引用訊息回到原群組追問。

- 在群聊詳細資料中查看交接、成員和檔案，找出誰接了任務、誰回覆了，以及成果在哪一則訊息中。

- 新增助手庫、角色頭像及「湖畔夜話」佈景主題。桌面圖示換成四位助手。

- Windows 版為應用程式自行管理的工具內建 Node.js 和 npm。外部工具仍使用自己的環境。

## 從舊版升級

1. 儲存工作並等待任務結束。建議先匯出重要資料的加密備份，妥善保存密碼。

2. 0.1.5 可在應用程式內檢查更新。手動升級時從系統匣結束舊版，執行安裝程式，沿用原來的 Windows 使用者、安裝範圍及目錄。無須先解除安裝。

3. 在「關於」確認版本為 0.1.6，再開啟原來的群聊。安裝程式會重新整理預設的桌面和開始功能表捷徑。若工作列圖示仍舊，可取消釘選後重新釘選。

## 這次驗證了什麼

在 Windows 沙箱內，以目前使用者身分從 GitHub 的 0.1.5 安裝程式原地升級到本版。安裝前後、首次啟動前，測試資料目錄中 47 個檔案的路徑、大小和 SHA-256 全部一致。桌面及開始功能表均顯示新圖示。啟動後可以查看原群聊、繼續私聊並搜尋原知識庫，重新啟動後新訊息仍在。新舊兩版的加密備份均已通過還原測試。

正式發行後，在另一套乾淨的 Windows 沙箱中透過 0.1.5 應用程式檢查更新。用戶端從 GitHub 下載的安裝程式與本頁 SHA-256 一致。安裝後 0.1.6 自動啟動，原有助手和設定仍在，預設捷徑顯示新圖示。

聊天使用隔離的測試模型。未涵蓋為所有使用者安裝或個人釘選的工作列圖示。

## 下載驗證

安裝程式尚未簽署。請在下載目錄執行下列命令，與[發行頁](https://github.com/jiangrui06/CustomBot/releases/tag/v0.1.6)及下方 SHA-256 核對。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\CustomBot-0.1.6-setup.exe
```

`d56c5b0e432bc74584e9f3643ea03d279f9e448409d8a4ca0bdcdb21e87bf6bb`

[SHA256SUMS.txt](https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/SHA256SUMS.txt) · [release-receipt.json](https://github.com/jiangrui06/CustomBot/releases/download/v0.1.6/release-receipt.json) · [0cfd6af](https://github.com/jiangrui06/CustomBot/commit/0cfd6af359f97f2453d0dbae8bfdc31d1869107a)
