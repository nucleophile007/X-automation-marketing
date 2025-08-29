// ==UserScript==
// @name         X Tweet AI Responder (Auto Loop)
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Automatically visits tweet pages and posts AI replies step by step
// @match        https://x.com/*
// @match        https://twitter.com/*
// @grant        none
// ==/UserScript==

(function () {
   console.log("hi");
  const tweets = JSON.parse(localStorage.getItem("ai_tweet_replies") || "[]");
    console.log(tweets)
  let index = parseInt(localStorage.getItem("ai_reply_index") || "-1");
    console.log(index)
    console.log(tweets.length)
  if (tweets.length === 0) return;

  // Initial trigger: If not started, set index and redirect to last tweet
  if (window.location.pathname === "/home" && index === -1) {
    localStorage.setItem("ai_reply_index", tweets.length - 1);
    const last = tweets[tweets.length - 1];
    window.open(`https://x.com/${last.author.screen_name}/status/${last.tweet_id}`,"win1", "width=400,height=400");
    return;
  }

  // Resume only if we're on a tweet page
  if (window.location.pathname.includes("/status/")) {
    if (index < 0 || index >= tweets.length) {
      console.log("✅ All tweets replied or invalid index.");
      localStorage.removeItem("ai_reply_index");
      return;
    }

    const tweet = tweets[index];
    console.log(`🔁 Replying to tweet ${index + 1} of ${tweets.length}`);

    const wait = (ms) => new Promise((res) => setTimeout(res, ms));

    async function handleReply() {
           console.log("⏳ Waiting for page to load...");
           await wait(7000);
           const replyBox = document.querySelector(
            '[data-testid="tweetTextarea_0"][contenteditable="true"]',
          );
          if (replyBox) {
            let message = tweet.reply.replace(/https?:\/\/\S+/g, '').replace(/[@#][\w]+/g, '').replace(/[\u{1F600}-\u{1F6FF}]/gu, '').replace(/!{2,}/g, '!').replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').replace(/[^\p{L}\p{M}\p{N}\s!'".,?:;-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 280);
            replyBox.focus();
            document.execCommand("insertText", false, message);
            replyBox.dispatchEvent(new InputEvent("input", { bubbles: true }));
            await wait(6000);
            const tweetButton = document.querySelector('button[data-testid="tweetButtonInline"]')

            if (tweetButton) {
              tweetButton.click();
              await wait(7000)
              localStorage.setItem("last_latest_tweet", tweet.created_at);
            } else {
              console.error("Tweet button not found.");
            }
          } else {
            console.error("Reply box not found.");
          }
      const nextIndex = index - 1;
      console.log(nextIndex)
      localStorage.setItem("ai_reply_index", nextIndex);
      const nextbatchtime=Math.floor(Math.random() * (5 * 60 * 1000 - 3 * 60 * 1000) + 3 * 60 * 1000);
      console.log(nextbatchtime);
      await wait(nextbatchtime);
      if (nextIndex >= 0) {
        const nextTweet = tweets[nextIndex];
        window.open(`https://x.com/${nextTweet.author.screen_name}/status/${nextTweet.tweet_id}`,"win1", "width=400,height=400");
      } else {
        console.log("🎉 All done!");
        localStorage.removeItem("ai_reply_index");
      }
    }

    handleReply();
  }
})();
