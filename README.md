# invoice-to-sheets

Gmail から支払・請求・領収書メールを検索し、支払情報を Google スプレッドシートへ一覧化する Google Apps Script MVP です。

## できること

- Gmail の検索クエリで対象メールを取得
- 金額、通貨、支払日、送信元、件名、受信日時を抽出
- Google スプレッドシートに追記
- Gmail Message ID による重複登録防止
- スプレッドシートのメニューから手動実行
- 時間主導トリガーによる定期実行

## ファイル構成

```text
.clasp.json.example
package.json
apps-script/
  Code.gs
  appsscript.json
docs/
  setup.md
```

## 最短セットアップ

1. 依存パッケージをインストールします。

   ```bash
   npm install
   ```

2. clasp で Google にログインします。

   ```bash
   npm run clasp:login
   ```

3. Apps Script プロジェクトを作成します。

   ```bash
   npm run clasp:create
   ```

   既存の Apps Script プロジェクトを使う場合は、`.clasp.json.example` を `.clasp.json` にコピーし、`scriptId` を設定してください。

4. Apps Script に反映します。

   ```bash
   npm run clasp:push
   ```

5. Apps Script エディタを開き、`setupInvoiceToSheets()` を実行して初期化します。

   ```bash
   npm run clasp:open
   ```

6. `importPaymentsFromGmail()` を実行します。

詳しい手順は [docs/setup.md](docs/setup.md) を参照してください。

## Gmail 検索クエリ

初期値は次のような支払系メールを対象にします。

```text
newer_than:90d (領収書 OR 支払い OR 支払 OR 請求 OR 購入 OR 注文 OR receipt OR invoice OR payment OR paid)
```

変更する場合は Apps Script の `setPaymentMailQuery()` を実行してください。

## 注意

この MVP はメール本文を正規表現で解析します。Amazon、Stripe、カード会社、SaaS などメール形式が多い場合は、送信元ごとの抽出ルールや AI による構造化抽出を追加すると精度を上げられます。

`.clasp.json` と `.clasprc.json` はローカルの認証情報や Apps Script プロジェクト ID を含むため、Git には含めません。
