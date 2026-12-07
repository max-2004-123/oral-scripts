# AAAI-26 生成影像偏好研究｜兩分鐘雙語逐字稿

對應《AAAI-26 Image Preference Study》正式版 7 張投影片。英文主講，繁體中文供對照。時間為排練參考。

## 第 1 頁｜兩張紅車，你選哪張？（0:00–0:16）

Good afternoon! Which red car image would you pick? [Pause.] If AI picked the same one, would it care about the same things? That’s what this AAAI paper asks.

大家午安！請看這兩張紅車的圖，你會選哪一張？［停一下］如果 AI 跟你選了同一張，它在意的地方會跟你一樣嗎？這就是這篇 AAAI 論文想問的問題。

## 第 2 頁｜同一對圖，七項評分（0:16–0:32）

The authors used fourteen generators. People and AI rated the same image pairs on six features, including visual appeal and object placement, then picked an overall favorite.

作者用十四個模型依相同提示生成圖片，再讓人和 AI 比較同一對圖。他們會評美感、物件位置等六個面向，最後選出整體比較喜歡的一張。

## 第 3 頁｜自己實測：杯子、書和床（0:32–0:53）

In my test, both top images show a cup and a book. In the photo, the cup sits on the books. Below, which image best matches “a bed above a person”? Is it also your favorite?

這是我自己做的測試。上面兩張都有杯子和書，可是照片裡的杯子放在書上。再看下面三張，哪張最符合「床在人的上面」？如果問你最喜歡哪張，你還會選同一張嗎？

## 第 4 頁｜總評相近，評分模式有差異（0:53–1:12）

People and AI sometimes agreed overall. Look at the bottom row. For people, visual appeal had the strongest link to overall preference, at point eight five. For Claude, including the requested objects was more closely linked to its choices than for people.

人和 AI 的總評有時會一致。請看人類熱力圖最下面一列。美感和總評的相關最高，是零點八五。至於指定物件有沒有出現，這一項跟 Claude 的總評，比跟人類的總評更有關聯。

## 第 5 頁｜把四項能力拆開測（1:12–1:23）

Next, the authors tested four features separately. Models checked poses, positions, and style, and scored visual appeal for comparison with AesExpert.

接著，作者把四項能力拆開測。模型要判斷姿勢、物件位置和風格，還要為美感打分，再把分數和 AesExpert 比較。

## 第 6 頁｜跑步和踢球也會判錯（1:23–1:43）

The models flagged these running and kicking poses as impossible. On the pose test, the human evaluator got seventy-eight percent right. GPT-4o got fifty-two percent, close to guessing.

模型把這兩張跑步和踢球的姿勢判成不可能。整個姿勢測試中，人類評審答對約百分之七十八，GPT-4o 只有百分之五十二，接近猜答案。

## 第 7 頁｜你會讓 AI 評哪一項？（1:43–2:00）

The same GPT-4o got seventy-five percent on object direction. For a sports poster, I might ask AI where the ball is and a person whether the pose looks right. Thank you.

同一個 GPT-4o 判斷物件方向時，答對約百分之七十五。所以挑運動海報時，我可能會請 AI 看球在哪裡，再請人看球員的姿勢合不合理。謝謝大家。
