# 可視化與檔案工具

## 功能與介面

- JSON：桌面輸入欄固定 320 px，文字與可視化共用右側工具列；Tabs 與複製並列，保留語法輸出及即時節點圖。
- DB Diagram：點擊「生成關聯圖」後才解析 DBML，支援 `?>`、`<?` 與 `Records`。圖中只顯示資料表結構與關聯，並支援拖曳、縮放與自動排版。
- SVG：以工具箱 logo 為範例，支援安全預覽、最佳化、旋轉、翻轉、React／React Native、PNG 與 Data URI 輸出。
- 分享偵錯：檢查公開網址的 HTTP、重新導向、canonical、Open Graph 與 Twitter；結果自動載入圖片，仍可隱藏。
- 圖片：在瀏覽器轉換 PNG、JPEG、WebP、ICO、BMP。ICO 包含 16／32／48／64／128／256 px 圖示；保持比例、置中並保留透明背景。BMP 為 24-bit、透明區域轉白底。
- 文件與影音：使用伺服器 LibreOffice、FFmpeg 轉換。輸出格式使用 shadcn Base Select，說明使用列點。
- PDF：本機解析縮圖與偵測加密；只有加密檔案才開啟 Base Dialog 詢問密碼，支援錯誤重試與取消。
- PDF 整理：合併、分割、擷取、排序、旋轉、刪除與解除加密；支援檔案／頁面及格狀／清單檢視。使用 dnd-kit 專用把手拖曳，也可使用左右按鈕或鍵盤空白鍵／方向鍵排序。

上傳統一使用官方 [Dice UI Base File Upload](https://diceui.com/docs/components/base/file-upload) registry 元件，提供拖放、格式／大小驗證與移除操作。密碼只保留於本次頁面記憶體，不寫入儲存空間或日誌。

## 處理位置與限制

| 工具            | 處理位置                        | 限制                                                          |
| --------------- | ------------------------------- | ------------------------------------------------------------- |
| JSON／DBML／SVG | 瀏覽器                          | JSON 1 MB、300 節點；DBML 200 KB、150 張表；SVG 1 MB          |
| 圖片            | 瀏覽器                          | 30 MB、8192 px、3200 萬像素；動畫僅保留一幀                   |
| PDF 預覽        | 瀏覽器 PDF.js Worker            | 20 個檔案、合計 30 MB、工作區 1000 頁；縮圖進入可視範圍才渲染 |
| 文件／PDF 輸出  | 伺服器                          | 合計 30 MB、每份／輸出 1000 頁、分割最多 200 份、120 秒       |
| 影音            | 伺服器                          | 100 MB、180 秒；GIF 為前 30 秒、640 px、10 fps                |
| 分享偵錯        | 伺服器抓取 HTML，瀏覽器載入圖片 | 5 次重新導向、15 秒、2 MB HTML                                |

所有伺服器檔案輸出上限 150 MB，每個應用程序最多同時執行兩項轉換。PDF 密碼透過 stdin 傳給 Python，不放在命令列。暫存目錄在完成、失敗或取消後清除；程序被外部強制終止時仍可能留下作業系統暫存檔。

分享偵錯對每次重新導向驗證 DNS 公開位址，固定連線 IP，不攜帶瀏覽器 Cookie，不執行遠端 JavaScript。圖片由瀏覽器自動連線至圖片來源，設定 `referrerPolicy="no-referrer"`。本工具不操作 Meta 快取或互動統計。

## 格式支援

| 類型         | 輸入                                                                              | 輸出                                                    |
| ------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 圖片         | PNG、JPEG、WebP、AVIF、GIF、BMP、SVG、ICO（依瀏覽器解碼能力）                     | PNG、JPEG、WebP、ICO、BMP                               |
| 文字文件     | DOC、DOCX、ODT、RTF、TXT、HTML、MD                                                | PDF、DOCX、ODT、RTF、TXT、HTML ZIP、EPUB                |
| 試算表       | XLS、XLSX、ODS、CSV、TSV                                                          | PDF、XLSX、ODS、CSV                                     |
| 簡報         | PPT、PPTX、ODP                                                                    | PDF、PPTX、ODP                                          |
| PDF 文件轉換 | PDF，可提供密碼                                                                   | TXT，不含 OCR                                           |
| 影音         | MP4、M4V、MOV、WebM、MKV、AVI、MPEG、WMV、FLV、GIF、MP3、WAV、M4A、AAC、OGG、FLAC | MP4、WebM、MOV、MKV、AVI、GIF、MP3、WAV、OGG、FLAC、AAC |

Office 轉換後字型與版面可能有差異；CSV 僅保留目前工作表，Markdown 以純文字處理，HTML 連同資源封裝 ZIP。不支援 PDF 轉可編輯 Word 或 OCR。

## API 契約

`POST /api/file-tools` 使用 `multipart/form-data`：

- `files`：一或多個 File。
- `kind`：`document`、`video`、`pdf`。
- `target`：依來源格式允許的輸出副檔名。
- `passwords`：JSON 字串陣列，順序對應檔案。
- `action`：PDF 可用 `merge`、`split`、`reorder`、`decrypt`、`text`、`inspect`；可視化工作區使用 `organize` 或 `organize-split`。
- `pages`：既有文字操作的頁碼／範圍。
- `selection`：可視化工作區的 JSON 陣列，每項為 `{file, page, rotation, splitAfter?}`；file 從 0 起、page 從 1 起、rotation 為 0／90／180／270。伺服器重新驗證索引、數量及旋轉值。

成功回傳 attachment，`inspect` 回傳 `{pages: number[]}`；驗證失敗為 400 `{code: string, error: string}`，忙碌為 429。所有結果使用 `Cache-Control: no-store`。`organize-split` 根據分割點輸出 ZIP，其餘可視化操作輸出 PDF。

## 部署

沿用 README：

```sh
docker compose up -d --build
```

部署時可設定 `TOOLBOX_REVISION` 為 `git rev-parse HEAD`，映像以 `org.opencontainers.image.revision` 記錄版本供驗證。

容器 `iistw-toolbox` 使用 6011 連接埠，以非 root 啟動。映像包含 LibreOffice、FFmpeg、Python、pypdf AES 支援及中文字型。不要清除既有資料 volume。反向代理若要支援完整檔案限制，需允許至少 101 MB request body 與 240 秒逾時。

本機開發可安裝 LibreOffice／FFmpeg，執行 `python -m pip install -r scripts/requirements-files.txt`。可透過 `PYTHON_PATH`、`LIBREOFFICE_PATH`、`FFMPEG_PATH` 指定引擎。`npm run dev` 與 production build 都會執行 `prepare:pdf`，從鎖定版本套件複製 Worker、字型及 CMap 到 `public/pdfjs/`，不依賴外部 CDN；這些產物不提交 Git。

## 驗證

- `npm run lint`、`npm run typecheck`、`npm test`。
- `python -m unittest discover -s tests -p test_pdf_tools.py`：PDF 密碼、合併、分割、頁序、旋轉及非法選取。
- `npm run test:e2e`：桌面與手機的實際元件操作，包括長檔名不溢出、拖曳／鍵盤排序、密碼重試／取消、Base Select、ICO／BMP 輸出。
- `tests/file-conversion.integration.ts` 可使用 esbuild 打包為 Node CJS，在包含引擎的 Docker 環境執行，驗證真實 Office、PDF 與影音轉換。
- 測試 PDF 為自製頁面及公開測試密碼 `test-password`，不包含真實使用者文件。

## PDF 工具分類

PDF 已獨立為 `/categories/pdf`，合併、分割、擷取頁面、整理頁面及解密各有專用頁面（`/tools/pdf-merge`、`pdf-split`、`pdf-extract`、`pdf-reorder`、`pdf-decrypt`）。舊 `/tools/pdf-tools` 重新導向分類頁。除合併可加入多份檔案，其餘工具每次處理一份 PDF。檔案處理方式獨立放在操作區上方；格式與使用資訊放在操作區下方。

## 檔案轉換介面

圖片、文件與影音採雙欄工作區，手機改為單欄。檔案處理方式維持上方獨立區域；格式資訊位於下方，使用預設收合的 shadcn Base Accordion，可點擊標題或以鍵盤展開。結果使用 shadcn Base Attachment，提供檔名、大小、狀態及等尺寸預覽／下載按鈕；圖片於 Dialog 顯示大圖。

轉換錯誤以穩定代碼回傳，前端依介面語言顯示右上角通知；上傳驗證顯示在來源區。純音訊可輸出 MP4 容器，製作 GIF 則必須有影像軌。

## 轉檔輸入限制

伺服器驗證 PDF 標頭與結尾、舊版 Office 檔案簽章及文件類型、文字格式和 Office 壓縮容器的必要項目。ZIP 最多 4096 項、單項 64 MiB、解壓合計 200 MiB。拒絕加密壓縮包、路徑穿越、巨集專案和 XML 外部實體宣告。影音需通過 ffprobe 格式比對，每邊最多 8192 像素，單幀最多 3200 萬像素。開發環境需有 Python、FFmpeg、ffprobe 與 LibreOffice，可透過 FFPROBE_PATH 指定探測工具。正式站僅 worker 執行轉檔，整合測試須使用 worker 映像。
