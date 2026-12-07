# AAAI-26 生成影像偏好研究｜雙語逐字稿

對應正式版 7 張投影片。英文在上，繁體中文在下。頁面時間為排練參考。

## 第 1 頁｜兩張紅車（0:00–0:12）

Good afternoon! If AI picked the same image as you, would it care about the same things?

大家午安！假如 AI 跟你選了一樣的圖，它會在意同樣的地方嗎？

## 第 2 頁｜同一對圖，七項評分（0:12–0:31）

To answer that, the authors used different models to generate images from the same prompt. They asked people and AI to look at the same pair, rate six features such as visual appeal, composition, and whether the requested objects appear, and then give an overall rating.

為了回答這個問題，作者讓不同模型用同一段提示生成圖片，再請人和 AI 看同一對圖，分別評美感、構圖、物件是否符合要求等六個面向，最後再給總評。

## 第 3 頁｜自己實測：杯子、書和床（0:31–0:50）

Take the cup and the book on the left. Both objects are there, but we can still ask: is the cup really to the left of the book?

像左邊的杯子和書，兩個物件都出現了，但我們還可以再問一句：**杯子真的在書的左邊嗎？**

Now look at these **three images** on the right. My prompt was “a bed above a person.” Which one matches it best? If I asked **which one you like best**, would you still pick the same one?

請看右邊這**三張圖**。我的提示是「床在人的上面」。你覺得哪張最符合？那如果問你**最喜歡哪張**，你還會選同一張嗎？

## 第 4 頁｜人類評分的熱力圖（0:50–1:10）

Look at the bottom row of the heatmap. For people, **visual appeal had the strongest correlation with overall preference, at 0.85.** Including the requested objects had a weaker correlation, at 0.68. The authors found that including the requested objects was more closely linked to Claude’s overall ratings than to people’s.

看熱力圖最下面一排。對人類來說，**美感跟整體偏好的相關最高，是 0.85**。指定物件有沒有出現，和總評的相關相對較低，是 0.68。作者也發現，Claude 的總評跟物件有沒有出現，關聯比人類更強。

## 第 5 頁｜把四項能力拆開測（1:10–1:19）

Next, the authors had models judge one thing at a time. They tested human poses, object positions, style, and visual appeal.

接著，作者讓模型一次只判斷一項，分別測人體姿勢、物件位置、風格和美感。

## 第 6 頁｜跑步和踢球也會判錯（1:19–1:41）

The biggest gap was in judging human poses. GPT-4o got about **75%** right on object positions and just **52%** on poses, close to guessing. Look at the two examples on the right. **People can run and kick a ball in those poses, but the models called them impossible.**

差距最明顯的是人體姿勢。GPT-4o 判斷物件位置答對約 **75%**，判斷姿勢卻只有 **52%**，接近猜答案。你看右邊這兩張，**跑步和踢球明明都做得到，模型卻判成不可能。**

## 第 7 頁｜你會讓 AI 評哪一項？（1:41–2:00）

So back to the opening question. If I asked AI to pick a sports poster, I’d first ask: **do I want it to check where the ball is, or whether the player’s pose makes sense?** This paper tests how much we can trust each of those judgments when AI helps us pick images. Thank you.

所以回到開頭，如果我要請 AI 幫我挑一張運動海報，我會先問：**我要它幫我看球放在哪裡，還是看球員的姿勢合不合理？** 這篇論文就是在測，當 AI 替我們挑圖時，哪些判斷可以信到什麼程度。謝謝大家。
