# Video metni (yaklaşık 7 dakika)

**Hazırlık**

- `npm run build`, sonra `npm start`. Adres: http://localhost:4000
- Tarayıcıda sadece bu sekme açık olsun. `.env` dosyası ekranda görünmesin.
- Metni bir kez sesli oku. Ezberleme, kendi cümlelerinle söyle.
- **[Ekran]** satırları ne yapacağını gösterir, okunmaz.

## 1. Problem (45 saniye)

**[Ekran: Plan sayfası]**

Hello, my name is Mehmet Velat Soydan. This is my project, Tourist Guide.

When we travel, we use many apps: one for maps, one for restaurants, one for history. The result is often a general plan that does not fit our budget. At a historical place, we search for information by hand. And without internet, we lose our guide.

Tourist Guide brings these needs together in one web application. It works for two pilot cities, Istanbul and Izmir.

## 2. The agents make a plan (2 minutes)

**[Ekran: Budget 60 yaz. Food seç. "We must see Topkapı Palace" ve "My grandmother..." notlarına tıkla]**

I want two days in Istanbul with a budget of sixty euros. I also write a normal note: we must see Topkapı Palace, and my grandmother cannot walk far.

**[Ekran: Create plan. Adımlar akarken anlat]**

This is not one question to one chatbot. Four agents work one after another. The Constraint Analyzer changes my note into strict limits. The Itinerary Planner uses tools: it searches for places and tests its own draft. Here the code check finds a problem: the plan is too expensive. So the Budget Optimizer changes some stops. At the end, the Final Reviewer approves the plan or sends it back.

**[Ekran: Sonuç. Bir durağa tıkla, Replace'e bas]**

The plan is under the budget. Every stop has a time, a price and the way to get there. I can also change a stop. The system only offers places that still fit my time and my budget.

## 3. Prompt engineering (1 minute 30 seconds)

**[Ekran: Inspector. Constraint Analyzer adımı, Prompt sekmesi]**

The Prompt Inspector shows how each agent works. Every prompt has the same parts: role, task, rules, examples and output format. Few-shot includes two examples. Zero-shot does not.

**[Ekran: Output sekmesi]**

The answer must be JSON and must match a schema. If it is wrong, the agent gets the errors and tries again. But JSON alone does not stop wrong information. For this reason, code checks every place, price and opening hour again.

**[Ekran: Prompt lab. Test düğmesine bas]**

In the Prompt lab, I test the prompts with six notes. One note tries to change the rules of the agent.

> **Demo modundaysan:** In this video the app runs in demo mode, so rules answer in place of the AI model. The rules understand four of six notes. This shows why a language model is useful here.
>
> **Canlı AI açıksa:** Ekrandaki gerçek sonuçları oku: Zero-shot was correct in ... of six notes, and few-shot in ... of six.

## 4. Travel like a local (45 seconds)

**[Ekran: Locals. Bir dile tıkla, sonra bir kişiye istek gönder]**

This page finds local hosts and other travelers. The match score has three parts: shared interests are fifty percent, a common language is thirty percent, and free days are twenty percent. I choose a day and send a request. These people are invented for the prototype.

## 5. Landmark scanner and offline mode (1 minute)

**[Ekran: Scanner. Galata Tower seç, noktalara tıkla]**

The scanner shows information on top of a landmark: history, ticket and local rules. This is a simulation of the AR view that I plan for a mobile version.

**[Ekran: Offline mode aç. Plan sayfasında kayıtlı geziyi aç, "What is my next stop?" sor]**

Now I turn on offline mode. My saved trip still opens, and the assistant answers from the saved data.

## 6. Results and conclusion (45 seconds)

**[Ekran: Prompt lab, "Plan 300 trips"]**

I tested the workflow with random trips. Without checks, only about sixty percent of random plans follow all rules. With the full workflow, all plans do. This test runs without AI and shows the value of the code checks.

The project has limits. Prices are sample data, and I have not tested it with real travelers yet. My next steps are real data, user accounts and a test in one city.

Thank you for watching.

---

**Yükleme:** YouTube'da görünürlük **Unlisted (Liste dışı)** olsun. Linki gizli sekmede aç, sonra rapora ekle.
