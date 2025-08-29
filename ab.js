// ==UserScript==
// @name         X Tweet AI Responder (CSP Safe + Filtered + Save)
// @namespace    http://tampermonkey.net/
// @version      1.3
// @description  Intercepts tweets and generates replies via OpenRouter API (CSP-bypassed, with keyword filtering + localStorage saving)
// @match        https://x.com/*
// @match        https://twitter.com/*
// @grant        GM_xmlhttpRequest
// @connect      openrouter.ai
// ==/UserScript==

(function () {
  const targetSubstring = "https://x.com/i/api/graphql/Ax7CF-QwwexcwNqLvOY8bg/SearchTimeline?";
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  const apiKey = 'your-open-router-api-key';
  const model = 'model used';
  let pendingReplies = 0;

  // 🔁 Save result to localStorage
  function saveToLocal(tweet) {
    const existing = JSON.parse(localStorage.getItem("ai_tweet_replies") || "[]");
    existing.push(tweet);
    localStorage.setItem("ai_tweet_replies", JSON.stringify(existing));
  }

  function filterTweet(tweet, createdAt,author) {
  const lower = tweet.toLowerCase();
  if (lower.startsWith("rt")) return null;
  const clean = lower.replace(/@\w+/g, "").trim();
  if (!clean.includes("yourkeywords")) return null;
  const lastStoredDateStr = localStorage.getItem("last_latest_tweet");
      console.log(lastStoredDateStr)
  if (lastStoredDateStr) {
    const lastDate = new Date(lastStoredDateStr);
      console.log(lastDate)
    const tweetDate = new Date(createdAt);
      console.log(tweetDate)
    if (isNaN(tweetDate.getTime())) return null;
    if (tweetDate <= lastDate) return null;
  }
  if(author=="your_x_id")return null;
  return clean;
  }



  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this._url = url;
    return originalXHROpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', function () {
      if (this._url.includes(targetSubstring)) {
        try {
          const json = JSON.parse(this.responseText);
          const instructions = json?.data?.search_by_raw_query?.search_timeline?.timeline?.instructions || [];

          const tweets = [];

          for (const instruction of instructions) {
            if (instruction.type === "TimelineAddEntries" && instruction.entries) {
              for (const entry of instruction.entries) {
                const content = entry.content;
                if (!content || content.entryType !== "TimelineTimelineItem") continue;

                const tweet = content.itemContent?.tweet_results?.result;
                const legacy = tweet?.legacy || {};
                const user = tweet?.core?.user_results?.result || {};
                const userLegacy = user.legacy || {};
                const userCore = user.core || {};

                const tweetObj = {
                  tweet_id: legacy.id_str || tweet?.rest_id,
                  text: legacy.full_text || '',
                  created_at: legacy.created_at,
                  author: {
                    name: userLegacy.name || userCore.name || '',
                    screen_name: userLegacy.screen_name || userCore.screen_name || '',
                  },
                  replied:false
                };


                const filteredText = filterTweet(tweetObj.text,tweetObj.created_at,tweetObj.author.screen_name);
                  console.log("hello")
                if (!filteredText) continue;

                tweets.push({ ...tweetObj, filteredText });
              }
            }
          }

          console.log(`📥 Filtered & accepted ${tweets.length} tweet(s) for AI reply.`);

          tweets.forEach((tweet, index) => {
              pendingReplies++;
            const prompt = `write prompts

Tweet to analyze:
${tweet.filteredText}`;

            // Delay to avoid spam
            setTimeout(() => {
              GM_xmlhttpRequest({
                method: "POST",
                url: "https://openrouter.ai/api/v1/chat/completions",
                headers: {
                  "Authorization": apiKey,
                  "Content-Type": "application/json"
                },
                data: JSON.stringify({
                  model,
                  messages: [{ role: 'user', content: prompt }]
                }),
                onload: function (response) {
                  try {
                    const data = JSON.parse(response.responseText);
                    const reply = data.choices?.[0]?.message?.content?.trim();
                    tweet.reply = reply || '❌ No reply';
                    console.log("🧠 Tweet + AI Reply:", tweet);
                    saveToLocal(tweet); // 💾 Save here
                  } catch (e) {
                    tweet.reply = '❌ Parse error';
                    console.error("❌ Parse Error:", e);
                    console.log("🧠 Tweet (no reply):", tweet);
                  }
                    finally {
               pendingReplies--;
               if (pendingReplies === 0) {
               console.log("✅ All replies complete. Redirecting...");
               setTimeout(() => {
                window.location.href = "https://x.com/home";
               }, 1000);
                    }
                  }
                },
                onerror: function (e) {
                  tweet.reply = '❌ Network error';
                  console.error("❌ AI Request Error:", e);
                  console.log("🧠 Tweet (no reply):", tweet);
                }
              });
            }, index * 2500);
          });

        } catch (err) {
          console.error("❌ Failed to parse XHR tweet response:", err);
        }
      }
    });

    return originalXHRSend.apply(this, args);
  };

  console.log('%c✅ Tampermonkey AI Tweet Interceptor (with filters + saving) active.', 'color: green; font-weight: bold;');
})();


