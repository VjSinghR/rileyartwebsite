const dialog = document.querySelector("[data-lightbox]");
if (dialog) {
  const image = dialog.querySelector("img");
  const caption = dialog.querySelector("p");
  document.querySelectorAll("[data-artwork]").forEach((button) => {
    button.addEventListener("click", () => {
      image.src = button.getAttribute("data-src") || "";
      image.alt = button.getAttribute("data-alt") || "";
      caption.textContent = button.getAttribute("data-alt") || "";
      dialog.showModal();
    });
  });
  dialog.querySelector("[data-close]")?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}
