<h2 id="blog-heading">Blog</h2>

{% for post in site.posts %}
<article class="paper blog-entry">
  <div class="paper-thumbnail">
    {% if post.cover_video %}
    <video class="blog-cover-video" muted loop playsinline preload="metadata" aria-hidden="true" poster="{{ post.cover | relative_url }}" width="{{ post.cover_width }}" height="{{ post.cover_height }}">
      <source src="{{ post.cover_video | relative_url }}" type="video/mp4">
    </video>
    <button class="blog-preview-toggle" type="button" aria-label="Play video preview" hidden>Play</button>
    {% else %}
    <img src="{{ post.cover | relative_url }}" alt="" width="{{ post.cover_width }}" height="{{ post.cover_height }}" loading="lazy">
    {% endif %}
  </div>
  <div class="paper-copy">
    <p class="eyebrow paper-meta"><time datetime="{{ post.date | date: '%Y-%m-%d' }}">{{ post.date | date: '%B %Y' }}</time></p>
    <h3><a href="{{ post.url | relative_url }}">{{ post.title | escape }}</a></h3>
    <p class="blog-summary">{{ post.description | escape }}</p>
  </div>
</article>
{% endfor %}
