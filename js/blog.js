(function () {
  var BACKEND = (window.APOGEE_BACKEND_URL || 'http://localhost:3001');
  var ADMIN_EMAIL = 'a.e.l.corporation@hotmail.com';
  var TOKEN_KEY = 'apogee_auth_token';

  var quill = null;
  var editingId = null;
  var currentArticle = null;
  var isAdmin = false;

  function getToken() { return localStorage.getItem(TOKEN_KEY); }

  function headers() {
    var h = { 'Content-Type': 'application/json' };
    var t = getToken();
    if (t) h['Authorization'] = 'Bearer ' + t;
    return h;
  }

  function formatDate(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function checkAdmin() {
    var token = getToken();
    if (!token) return;
    fetch(BACKEND + '/api/auth/me', { headers: { 'Authorization': 'Bearer ' + token } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.authenticated && data.user.email === ADMIN_EMAIL) {
          isAdmin = true;
          document.getElementById('admin-bar').classList.add('visible');
        }
      })
      .catch(function () {});
  }

  function loadArticles() {
    var url = isAdmin ? BACKEND + '/api/blog/all' : BACKEND + '/api/blog';
    fetch(url, { headers: headers() })
      .then(function (r) { return r.json(); })
      .then(function (articles) { renderGrid(articles); })
      .catch(function () { renderGrid([]); });
  }

  function renderGrid(articles) {
    var grid = document.getElementById('blog-grid');
    if (!articles.length) {
      grid.innerHTML = '<div class="blog-empty">Aucun article pour le moment.</div>';
      return;
    }
    grid.innerHTML = articles.map(function (a) {
      var draft = (!a.published) ? '<span style="color:#f59e0b;font-size:0.78rem;font-weight:600;"> [Brouillon]</span>' : '';
      return '<div class="blog-card" data-slug="' + a.slug + '">' +
        '<div class="blog-card-date">' + formatDate(a.createdAt) + '</div>' +
        '<h2>' + escapeHtml(a.title) + draft + '</h2>' +
        '<p>' + escapeHtml(a.excerpt || '') + '</p>' +
        '<span class="blog-card-link">Lire l\'article &rarr;</span>' +
        '</div>';
    }).join('');

    grid.querySelectorAll('.blog-card').forEach(function (card) {
      card.addEventListener('click', function () {
        var slug = card.getAttribute('data-slug');
        var article = articles.find(function (a) { return a.slug === slug; });
        if (article) showArticle(article);
      });
    });
  }

  function showArticle(article) {
    currentArticle = article;
    document.getElementById('blog-list-view').style.display = 'none';
    var view = document.getElementById('blog-article-view');
    view.style.display = 'block';
    document.getElementById('article-title').textContent = article.title;
    document.getElementById('article-meta').textContent = 'Publié le ' + formatDate(article.createdAt);
    document.getElementById('article-body').innerHTML = article.content;
    if (isAdmin) document.getElementById('article-admin').classList.add('visible');
    injectArticleSchema(article);
    window.scrollTo(0, 0);
  }

  function injectArticleSchema(article) {
    var el = document.getElementById('article-schema');
    if (el) el.remove();
    var script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'article-schema';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Article',
      'headline': article.title,
      'description': article.excerpt || '',
      'datePublished': article.createdAt,
      'dateModified': article.updatedAt || article.createdAt,
      'author': { '@type': 'Person', 'name': 'Mattéo LICINA' },
      'publisher': { '@type': 'Organization', 'name': 'Apogée', 'logo': { '@type': 'ImageObject', 'url': 'https://apogeeael.com/img/favicon.png' } },
      'mainEntityOfPage': 'https://apogeeael.com/blog.html'
    });
    document.head.appendChild(script);
  }

  function showList() {
    document.getElementById('blog-article-view').style.display = 'none';
    document.getElementById('blog-list-view').style.display = 'block';
    document.getElementById('article-admin').classList.remove('visible');
    var el = document.getElementById('article-schema');
    if (el) el.remove();
    currentArticle = null;
    loadArticles();
  }

  function openEditor(article) {
    editingId = article ? article.id : null;
    document.getElementById('editor-heading').textContent = article ? 'Modifier l\'article' : 'Nouvel article';
    document.getElementById('editor-title').value = article ? article.title : '';
    document.getElementById('editor-excerpt').value = article ? (article.excerpt || '') : '';
    if (!quill) {
      quill = new Quill('#quill-editor', {
        theme: 'snow',
        modules: {
          toolbar: [
            [{ header: [2, 3, false] }],
            ['bold', 'italic', 'underline', 'strike'],
            [{ list: 'ordered' }, { list: 'bullet' }],
            ['blockquote', 'link', 'image'],
            ['clean']
          ]
        }
      });
    }
    if (article) {
      quill.root.innerHTML = article.content;
    } else {
      quill.root.innerHTML = '';
    }
    document.getElementById('editor-overlay').classList.add('open');
  }

  function closeEditor() {
    document.getElementById('editor-overlay').classList.remove('open');
    editingId = null;
  }

  function saveArticle(published) {
    var title = document.getElementById('editor-title').value.trim();
    var excerpt = document.getElementById('editor-excerpt').value.trim();
    var content = quill.root.innerHTML;
    if (!title) { alert('Le titre est requis.'); return; }
    if (quill.getText().trim().length < 10) { alert('Le contenu est trop court.'); return; }

    var method = editingId ? 'PUT' : 'POST';
    var url = editingId ? BACKEND + '/api/blog/' + editingId : BACKEND + '/api/blog';

    fetch(url, {
      method: method,
      headers: headers(),
      body: JSON.stringify({ title: title, excerpt: excerpt, content: content, published: published })
    })
      .then(function (r) {
        if (!r.ok) throw new Error('Erreur serveur');
        return r.json();
      })
      .then(function () {
        closeEditor();
        showList();
      })
      .catch(function () { alert('Erreur lors de la sauvegarde.'); });
  }

  function deleteArticle(id) {
    if (!confirm('Supprimer cet article définitivement ?')) return;
    fetch(BACKEND + '/api/blog/' + id, { method: 'DELETE', headers: headers() })
      .then(function (r) {
        if (!r.ok) throw new Error();
        showList();
      })
      .catch(function () { alert('Erreur lors de la suppression.'); });
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  document.addEventListener('DOMContentLoaded', function () {
    checkAdmin();
    setTimeout(loadArticles, 300);

    document.getElementById('btn-new-article').addEventListener('click', function () { openEditor(null); });
    document.getElementById('btn-back').addEventListener('click', showList);
    document.getElementById('btn-cancel-editor').addEventListener('click', closeEditor);
    document.getElementById('btn-publish').addEventListener('click', function () { saveArticle(true); });
    document.getElementById('btn-save-draft').addEventListener('click', function () { saveArticle(false); });
    document.getElementById('btn-edit-article').addEventListener('click', function () {
      if (currentArticle) openEditor(currentArticle);
    });
    document.getElementById('btn-delete-article').addEventListener('click', function () {
      if (currentArticle) deleteArticle(currentArticle.id);
    });
  });
})();
