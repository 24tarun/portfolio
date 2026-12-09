---
title: "Tarun’s Beer Review"
date: "2026-04-17"
---

I built Tarun’s Beer Review as a way to learn how an application’s backend fits together. The idea was to make a useful place to keep beer reviews.

I chose Firestore, a NoSQL document database, to store the reviews. Since the reviews don’t have relationships with one another, this felt like the right opportunity for me to try a NoSQL database.

Image uploads were an important UX decision. I wanted people to be able to upload their photos without having to resize or compress them first. The app accepts images up to 50 MB, then automatically compresses them to around 4 MB before storing them. That leaves room for normal large photos while guarding against enormous files.

I also built a lightweight custom admin panel so I can manage reviews directly on the website. Behind it are protected APIs and endpoints for adding, editing, and deleting reviews, along with handling their images. Building those backend operations gave me a practical way to learn how the pieces of an application fit together.
