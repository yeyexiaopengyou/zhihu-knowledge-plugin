async function loadSamples() {
  const res = await fetch("../data/sample-posts.json");
  const data = await res.json();
  const list = document.getElementById("result-list");
  list.innerHTML = "";
  data.posts.forEach((post) => {
    const el = document.createElement("article");
    el.className = "post-preview";
    el.innerHTML = `<strong>${post.authorName}</strong><p>${post.summary}</p><small>${(post.tags || []).join(" · ")}</small>`;
    el.addEventListener("click", () => openWorkbench(post));
    list.appendChild(el);
  });
}

function openWorkbench(post) {
  document.getElementById("page-results").classList.add("hidden");
  document.getElementById("page-workbench").classList.remove("hidden");
  document.getElementById("post-card").innerHTML = `
    <h2>${post.title}</h2>
    <p>${post.summary}</p>
    <p><strong>${post.authorName}</strong></p>
    <p><a href="${post.url}" target="_blank" rel="noopener">打开原帖</a></p>
    <p><small>示意数据 · ${post.contentId}</small></p>
  `;
}

function goResults(event) {
  if (event) event.preventDefault();
  document.getElementById("page-workbench").classList.add("hidden");
  document.getElementById("page-results").classList.remove("hidden");
}

document.getElementById("back-results").addEventListener("click", goResults);
document.getElementById("nav-home").addEventListener("click", goResults);
document.getElementById("brand").addEventListener("click", goResults);
loadSamples();
