# セットアップ手順

## 1. 依存パッケージをインストール

```bash
npm install
```

## 2. clasp にログイン

```bash
npm run clasp:login
```

ブラウザで Google アカウントの認証が開きます。

## 3. Apps Script プロジェクトを用意

新規作成する場合:

```bash
npm run clasp:create
```

既存の Apps Script プロジェクトを使う場合:

1. `.clasp.json.example` を `.clasp.json` にコピーします。
2. Apps Script エディタのプロジェクト設定でスクリプト ID を確認します。
3. `.clasp.json` の `scriptId` に貼り付けます。

`.clasp.json` は Git 管理しません。

## 4. Apps Script に反映

```bash
npm run clasp:push
```

このリポジトリでは `.clasp.json` の `rootDir` を `apps-script` にするため、`apps-script/Code.gs` と `apps-script/appsscript.json` だけが Apps Script 側へアップロードされます。

## 5. 初期化

Apps Script エディタを開きます。

```bash
npm run clasp:open
```

Apps Script エディタで `setupInvoiceToSheets` を選択して実行します。

初回実行時は Gmail とスプレッドシートへのアクセス許可が求められます。

## 6. 取り込み

Apps Script エディタで `importPaymentsFromGmail` を実行します。

またはスプレッドシートを再読み込みし、メニューの `Invoice to Sheets` > `Gmail から取り込み` を選択します。

## 7. デプロイ

必要に応じて Apps Script のデプロイを作成します。

```bash
npm run clasp:deploy
```

単にスプレッドシートのコンテナバインドスクリプトとして使うだけなら、通常は `clasp:push` の後に関数を実行すれば使えます。

## 8. 検索条件を変更する

スプレッドシートのメニューから `Invoice to Sheets` > `検索クエリを設定` を選ぶと、現在の検索クエリを上書きできます。

コードから変更する場合は、Apps Script エディタで次のように実行する関数を一時的に作っても構いません。

```javascript
function updateQuery() {
  setPaymentMailQuery('newer_than:30d (from:amazon.co.jp OR from:stripe.com OR 領収書 OR receipt)');
}
```

初期値:

```text
newer_than:90d (領収書 OR 支払い OR 支払 OR 請求 OR 購入 OR 注文 OR receipt OR invoice OR payment OR paid)
```

設定例:

```text
newer_than:30d (from:amazon.co.jp OR from:stripe.com OR 領収書 OR receipt)
```

## 9. 自動実行

`installDailyTrigger` を実行すると、毎日 7 時台に自動取り込みします。

不要になった場合は `deleteImportTriggers` を実行してください。

## スプレッドシートの列

- Imported At
- Payment Date
- Merchant
- Amount
- Currency
- Subject
- From
- Received At
- Message ID
- Thread ID
- Gmail Link
- Matched Text
- Notes

## 抽出精度を上げるコツ

- Gmail 検索クエリで対象メールを絞る
- よく使うサービスの送信元を `from:` で追加する
- 金額が複数出るメールは、現在は最大金額を採用する
- 必要なら送信元ごとの専用ルールを `extractPaymentDetails_` に追加する
