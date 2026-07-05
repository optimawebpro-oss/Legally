'use strict';

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('../config/storage');

const JWT_SECRET = process.env.SESSION_SECRET;
const ADMIN_EMAIL = 'a.e.l.corporation@hotmail.com';
const BLOG_FILE = path.join(DATA_DIR, 'blog.json');

function loadArticles() {
  try { return JSON.parse(fs.readFileSync(BLOG_FILE, 'utf8')); }
  catch { return []; }
}

function saveArticles(articles) {
  fs.writeFileSync(BLOG_FILE, JSON.stringify(articles, null, 2), 'utf8');
}

function getUser(req) {
  try {
    const h = req.headers.authorization;
    if (!h || !h.startsWith('Bearer ')) return null;
    return jwt.verify(h.slice(7), JWT_SECRET);
  } catch { return null; }
}

function requireAdmin(req, res, next) {
  const user = getUser(req);
  if (!user || user.email !== ADMIN_EMAIL) return res.status(403).json({ error: 'Accès refusé' });
  req.user = user;
  next();
}

// GET /api/blog — public, list all published articles
router.get('/', (req, res) => {
  const articles = loadArticles().filter(a => a.published);
  articles.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(articles);
});

// GET /api/blog/all — admin only, list all articles including drafts
router.get('/all', requireAdmin, (req, res) => {
  const articles = loadArticles();
  articles.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(articles);
});

// GET /api/blog/:slug — public, get single article
router.get('/:slug', (req, res) => {
  const article = loadArticles().find(a => a.slug === req.params.slug && a.published);
  if (!article) return res.status(404).json({ error: 'Article non trouvé' });
  res.json(article);
});

// POST /api/blog — admin only, create article
router.post('/', requireAdmin, (req, res) => {
  const { title, content, excerpt, published } = req.body;
  if (!title || !content) return res.status(400).json({ error: 'Titre et contenu requis' });

  const articles = loadArticles();
  const slug = title.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
    + '-' + Date.now().toString(36);

  const article = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    slug,
    title,
    content,
    excerpt: excerpt || '',
    published: published !== false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  articles.push(article);
  saveArticles(articles);
  res.status(201).json(article);
});

// PUT /api/blog/:id — admin only, update article
router.put('/:id', requireAdmin, (req, res) => {
  const articles = loadArticles();
  const idx = articles.findIndex(a => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Article non trouvé' });

  const { title, content, excerpt, published } = req.body;
  if (title) articles[idx].title = title;
  if (content) articles[idx].content = content;
  if (excerpt !== undefined) articles[idx].excerpt = excerpt;
  if (published !== undefined) articles[idx].published = published;
  articles[idx].updatedAt = new Date().toISOString();

  saveArticles(articles);
  res.json(articles[idx]);
});

// DELETE /api/blog/:id — admin only, delete article
router.delete('/:id', requireAdmin, (req, res) => {
  let articles = loadArticles();
  const before = articles.length;
  articles = articles.filter(a => a.id !== req.params.id);
  if (articles.length === before) return res.status(404).json({ error: 'Article non trouvé' });
  saveArticles(articles);
  res.json({ success: true });
});

module.exports = router;
