# セットアップ手順

## 1. スプレッドシートを作成

Google スプレッドシートを新規作成し、任意の名前を付けます。

## 2. Apps Script を開く

スプレッドシートのメニューから `拡張機能` > `Apps Script` を開きます。

## 3. コードを配置

このリポジトリの `apps-script/Code.gs` を Apps Script エディタの `Code.gs` に貼り付けます。

`appsscript.json` を表示できない場合は、Apps Script エディタの設定で「appsscript.json マニフェスト ファイルをエディタで表示する」をオンにしてください。

その後、このリポジトリの `apps-script/appsscript.json` を Apps Script 側の `appsscript.json` に貼り付けます。

## 4. 初期化

Apps Script エディタで `setupInvoiceToSheets` を選択して実行します。

初回実行時は Gmail とスプレッドシートへのアクセス許可が求められます。

## 5. 取り込み

Apps Script エディタで `importPaymentsFromGmail` を実行します。

またはスプレッドシートを再読み込みし、メニューの `Invoice to Sheets` > `Gmail から取り込み` を選択します。

## 6. 検索条件を変更する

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

## 7. 自動実行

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
