# 人與 AI 眼中的好圖，一樣嗎？｜英中逐頁講稿

## 第 1 頁｜人與 AI 眼中的好圖，一樣嗎？

Hi everyone. Take a look at the pictures on the right. Pick a pair. Which image would you keep? Take a second to think about what made you choose it. Maybe the colors caught your eye. Maybe something about the other image looked a little off.

大家好。請看右邊的圖片，任選一組。如果只能留一張，你會留哪張？想一下剛剛是什麼讓你做了決定。也許是顏色吸引你，也可能是另一張圖有個地方看起來怪怪的。

Now imagine an AI picks the same image. Did it notice the same thing you did? That question is at the heart of this AAAI paper by Rishab Parthasarathy and his colleagues. They asked people and AI models to judge the same images, then looked closely at where their judgments lined up.

假設 AI 也選了同一張，它注意到的地方會跟你一樣嗎？這就是 Parthasarathy 和兩位合作者在這篇 AAAI 論文裡想回答的問題。他們請人和 AI 評同一批圖，再仔細比較雙方在哪些地方意見一致。

## 第 2 頁｜同一對圖，連問七個問題

The researchers used fourteen image generators. For each comparison, two images were generated from the same text prompt. More than forty AI researchers took part. Each rater saw a pair of images and used a five-point scale to show how strongly they preferred one over the other.

作者選了十四個影像生成模型。每次比較的兩張圖都來自同一段文字提示。參與評分的有四十多位 AI 研究者，他們每次看一對圖，用五級量表表示自己偏好哪張，以及偏好的程度。

Think of a prompt asking for a cup to the left of a book. Both objects might appear, but the cup could be on the wrong side. That explains why the authors scored object presence and composition separately. They also asked about visual appeal, style, artifacts, and anatomy. Finally, they asked for an overall preference.

舉例來說，提示詞要求「杯子在書的左邊」。杯子和書可能都畫出來了，可是杯子擺錯邊。這就是為什麼要把物件符合度和構圖分開評。其他項目還有美感、風格、生成瑕疵和人體結構，最後再問整體比較喜歡哪一張。

## 第 3 頁｜這群評審的偏好能代表誰？

Before comparing people with AI, the authors checked their human ratings. In the plot on the right, each point represents an image generator. A generator that did well with the study group usually did well on ImgSys, a separate platform where users compare generated images. The correlation between the two sets of scores was zero point eight seven.

在比較人和 AI 之前，作者先檢查人工評分。右圖的每個點代表一個生成模型。在這群研究者手中得分高的模型，通常在另一個讓使用者比較生成影像的平台 ImgSys 上也表現得好。兩組分數的相關係數是零點八七。

The authors also asked college students to rate a subset. Across categories, their correlations with the researchers ranged from zero point seven five to zero point eight eight. One detail matters here. Each original pair had just one rater, so the platform comparison tells us about generator rankings. It cannot tell us whether two people would pick the same picture every time.

作者也找大學生評其中一部分資料，各項分數與研究者評分的相關介於零點七五到零點八八。這裡有個細節，每對原始圖片只由一個人評，所以平台之間的比較能說明模型排名的趨勢。至於兩個人看到同一對圖是否每次都選一樣，這個比較回答不了。

## 第 4 頁｜總評的第一名取決於怎麼比

Which AI came closest to people overall? It depends on what we measure. Pearson correlation tells us whether scores tend to rise and fall together. On that measure, PickScore led with about zero point five, followed by GPT-4o at about zero point four six.

哪個 AI 的整體評價最接近人？要看用哪個指標。皮爾森相關係數衡量兩組分數是否傾向一起升降。在這個指標上，PickScore 以大約零點五領先，GPT-4o 大約是零點四六。

Cohen’s kappa asks a different question. How often do the rating categories match, after accounting for agreement we would expect by chance? Here GPT-4o came first, just ahead of PickScore. Imagine that I slightly prefer the left image and you strongly prefer it. We picked the same side, but we gave different ratings.

柯恩的 kappa 係數問的是另一個問題：扣除碰巧一致的情況後，雙方有多常給出相同等級？這次 GPT-4o 略高於 PickScore。想像一下，我稍微偏好左圖，你非常偏好左圖。我們選了同一邊，給的等級卻不一樣。

## 第 5 頁｜人類的總評與美感密切相關

The authors then compared each group’s overall ratings with its own ratings for individual features. In the human ratings on the right, look at the row marked overall. Visual appeal was closely related to the final choice. Simply including the requested objects had a weaker relationship with that choice.

接下來，作者在每一組評審內部，比較總評和各項分數的關係。請看右邊人類評分矩陣裡標著 overall 的那一列。美感和最後的選擇密切相關；至於有沒有畫出指定物件，和總評的關聯就比較弱。

Claude showed a stronger link between object presence and its overall choice. GPT-4o showed very weak links among many of its individual feature ratings. These patterns tell us how the scores move together. To find out what the models can actually recognize, the authors designed a second experiment.

Claude 的總評跟物件是否齊全有較強的關聯。GPT-4o 則有許多分項評分彼此關聯很弱。這些結果呈現的是分數怎麼一起變動。模型實際能辨認哪些特徵？為了回答這個問題，作者設計了第二個實驗。

## 第 6 頁｜把每一項能力拆開測

This time, the models saw one image at a time. Three tasks had yes-or-no answers. Is this body pose physically possible? Are the objects arranged in the direction given in the prompt? Does the image match the requested style? By controlling how each image was generated, the researchers could check the answer.

這次模型一次只看一張圖。有三項任務只要回答是或否：這個人體姿勢做得出來嗎？物件排列的方向符合提示嗎？圖片符合指定風格嗎？研究者能控制圖片的生成方式，所以可以核對答案。

The fourth task, visual appeal, worked differently. The model gave each image a score from one to ten. The authors compared those scores with scores from an existing model called AesExpert. So a high correlation here means the model learned to match that particular judge’s taste.

第四項美感任務的做法不同。模型要替每張圖打一到十分，再把分數和既有的美感評分模型 AesExpert 做比較。因此，這一項相關係數高，代表模型學到了接近這位特定評審的偏好。

## 第 7 頁｜動作越少見，模型越可能看錯嗎？

Look at the two poses on the right. One person is kicking a ball and the other is running. Both poses are possible, yet models flagged them as anatomically incorrect. The test set was evenly split between valid and distorted poses, so random guessing would get about half right.

請看右邊這兩個姿勢，一個在踢球，另一個在跑步。這兩個動作人體都做得到，模型卻把它們判成不合理。測試資料裡，合理和扭曲的姿勢各占一半，所以隨機猜大約會答對一半。

People got about seventy-eight percent right. GPT-4o got about fifty-two percent, and even the best fine-tuned model reached only about fifty-eight percent. The authors tried asking the models to estimate joint angles first. Their final judgments were still close to chance. These examples show how an ordinary movement can trip up an image judge.

人類大約答對百分之七十八，GPT-4o 大約答對百分之五十二，連表現最好的微調模型也只有大約百分之五十八。作者還試過請模型先估關節角度，最後判斷的表現依然接近猜測。從這兩個例子可以看到，日常動作就可能讓影像評審判錯。

## 第 8 頁｜評估生成影像，要問模型在哪裡可靠

Now compare that with the direction task. GPT-4o got about seventy-five percent right. A model trained specifically for the task reached about ninety-one percent. That is a much stronger result than we saw for anatomy. When we choose an automated judge, it matters which part of the image we need it to check.

再來對照物件方向的任務。GPT-4o 大約答對百分之七十五，專門針對這項任務訓練的模型達到大約百分之九十一。這比剛才人體結構的表現好得多。所以選擇自動評審時，要先想清楚我們需要它檢查圖片的哪個部分。

Let’s go back to your first choice. Suppose you are choosing a poster for a sports brand. You could ask a model to check whether the requested objects are in place, then ask a person to look closely at the athlete’s pose. Given the results we just saw, which check would you trust the model to do on its own? Thank you.

回到大家一開始的選擇。假設你在幫運動品牌挑海報，可以先請模型檢查指定物件的位置，再請人仔細看運動員的姿勢。看完這些結果，你願意把哪一項檢查完全交給模型？謝謝大家。
