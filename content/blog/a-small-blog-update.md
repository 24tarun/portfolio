---
title: "A small blog update"
date: "2026-12-09"
draft: false
---

With a midterm two days away, I needed a break from studying. I started tinkering with my portfolio and decided to add a blog. I wanted to be able to write and edit entries myself, instead of asking ChatGPT or Claude to change the site whenever I had something to add.

I considered using Supabase, but I didn’t want to run a separate database for a small personal project. Since the site already lives in a GitHub repository, I chose to store each post as a Markdown file there. The site reads those files to build the post list and render each article. That keeps the content alongside the code, gives me Git history for edits, and avoids adding another service to maintain.

I added GitHub OAuth so I can sign in to a small custom admin panel. When I save a post or upload an image, the site uses GitHub’s APIs to commit the Markdown file or media to the repository. Vercel then deploys the change, and the published site picks it up. The tradeoff is that drafts are also visible in the public repository, even though they don’t appear on the site.

Most of the implementation was done by GPT-6 Luna (medium). I got a writing workflow that fits the way the portfolio is already built, without introducing a separate database.
