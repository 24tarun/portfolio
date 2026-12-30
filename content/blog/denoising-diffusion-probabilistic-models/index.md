---
title: "[Seminar Presentation] Denoising Diffusion Probabilistic Models"
date: "2025-08-13"
draft: false
---

For my GMCV’25 seminar talk, part of Generative Models for Computer Vision, I presented denoising diffusion probabilistic models (DDPMs). I wanted to explain how a model can learn to generate images by learning to reverse a gradual noising process. The talk began with the earlier diffusion probabilistic model from Sohl-Dickstein and colleagues, then focused on the DDPM formulation introduced by Ho, Jain, and Abbeel in their [2020 paper on arXiv](https://arxiv.org/abs/2006.11239).

The central idea is to take a training image and progressively add Gaussian noise over many steps until it becomes nearly indistinguishable from noise. A neural network learns the reverse process: given a noisy image and its timestep, it predicts the noise added at that step. Repeating this denoising process, starting from random noise, produces a new image. I walked through the forward and reverse processes, the variance schedule, and how predicting noise gives a simpler training objective than directly learning the full reverse transition.

I also covered the variational training objective and the practical sampling procedure, then finished with later improvements. In particular, DDIMs make sampling faster by allowing the process to move across larger timestep gaps instead of taking every denoising step. The presentation helped me organize the mathematical details—from the Markov process and training loss to image generation—into one account of how DDPMs work and how later methods build on them.

[[pdf:./attachments/ddpm-gmcv25.pdf]]
