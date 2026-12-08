# AAAI-26 生成影像偏好研究｜雙語逐字稿

對應正式版 7 張投影片。英文在上，繁體中文在下。頁面時間為排練參考。

## 第 1 頁｜兩張紅車 （0:00–0:12）

Good afternoon! I’m 劉哲辰. Today we’ll talk about what makes a good generated image. If AI picked the same image as you, would it care about the same things?

大家午安！我是劉哲辰。今天我們來談談，什麼樣的生成圖片才算好圖。假如 AI 跟你選了一樣的圖，它會在意同樣的地方嗎？

## 第 2 頁｜同一對圖，七項評分 （0:12–0:31）

To answer that question, the authors used different models to generate images from the same prompt. Then they asked people and AI to look at the same pair of images, rate six aspects such as visual appeal, composition, and whether the requested objects appear, and finally give an overall rating.

為了回答這個問題，作者讓不同模型用同一段提示生成圖片，再請人和 AI 看同一對圖，分別評美感、構圖、物件是否符合要求等六個面向，最後再給總評。

## 第 3 頁｜自己實測：杯子、書和床 （0:31–0:50）

Look at the top row. Both objects are there, but **is the cup really to the left of the book?**

看上排。兩個物件都有出現，但**杯子真的在書的左邊嗎？**

Now look at the **three images in the bottom row**. My prompt was “a bed above a person.” The image on the far right also has a cup and books from the previous task. Which image do you think matches the prompt best?

再看下排這**三張圖**。我的提示是「床在人的上面」。最右邊那張也出現了上一個任務裡的杯子和書。你覺得哪一張最符合提示？

## 第 4 頁｜人類評分的熱力圖 （0:50–1:10）

People and AI agreed to some extent overall, but the links between individual features and overall ratings differed. Look at the bottom row of the heatmap. For people, **visual appeal had the strongest correlation with overall preference, at 0.85.** Whether the requested objects appeared had a weaker correlation with the overall rating, at 0.68.

人和 AI 的總評有一定程度的一致，但總評和各項特徵的關聯不完全一樣。看熱力圖最下面一排。對人類來說，**美感跟整體偏好的相關最高，是 0.85**。指定物件有沒有出現，和總評的相關相對較低，是 0.68。

## 第 5 頁｜把四項能力拆開測 （1:10–1:19）

Next, the authors asked the models to judge one thing at a time. They tested human poses, object positions, style, and visual appeal separately.

接著，作者讓模型一次只判斷一項，分別測人體姿勢、物件位置、風格和美感。

## 第 6 頁｜跑步和踢球也會判錯 （1:19–1:41）

The biggest gap was in judging human poses. GPT-4o got about **75%** right on object positions, but only **52%** on poses. The human evaluator got about 78%, and guessing would get about 50%. Look at the two images on the right. **People can run and kick a ball in those poses, but the models called them impossible.**

差距最明顯的是人體姿勢。GPT-4o 判斷物件位置答對約 **75%**，判斷姿勢卻只有 **52%**。同一項姿勢測試，人類評審答對約 78%，亂猜約 50%。你看右邊這兩張，**跑步和踢球明明都做得到，模型卻判成不可能。**

## 第 7 頁｜你會讓 AI 評哪一項？ （1:41–2:00）

For a sports poster, **would you trust AI to check where the ball is or whether the player’s pose makes sense?**

如果要挑一張運動海報，**你會相信 AI 能看出球在哪裡，還是能判斷球員的姿勢合不合理？**

My guess is that the models struggled to understand how people move in 3D. I wonder if today’s models would do better on the same test. Thank you.

我猜，當時的模型可能還不太理解人在三維空間裡怎麼動。如果用同一套題目測現在的模型，它們會不會判得更準？謝謝大家。
