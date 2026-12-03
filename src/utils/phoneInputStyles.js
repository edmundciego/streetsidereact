let phoneInputStylesPromise;

export const loadPhoneInputStyles = () => {
  if (typeof document === "undefined") return Promise.resolve();
  if (phoneInputStylesPromise) return phoneInputStylesPromise;

  const existingLink = document.querySelector(
    'link[data-phone-input-styles="true"]'
  );
  if (existingLink) {
    if (
      existingLink.dataset.loaded === "true" ||
      existingLink.dataset.failed === "true"
    ) {
      phoneInputStylesPromise = Promise.resolve();
    } else {
      phoneInputStylesPromise = new Promise((resolve) => {
        const finish = () => resolve();
        existingLink.addEventListener("load", finish, { once: true });
        existingLink.addEventListener("error", finish, { once: true });
      });
    }
    return phoneInputStylesPromise;
  }

  phoneInputStylesPromise = new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/phone-input/style.css";
    link.dataset.phoneInputStyles = "true";
    link.addEventListener(
      "load",
      () => {
        link.dataset.loaded = "true";
        resolve();
      },
      { once: true }
    );
    link.addEventListener(
      "error",
      () => {
        link.dataset.failed = "true";
        resolve();
      },
      { once: true }
    );
    document.head.appendChild(link);
  });

  return phoneInputStylesPromise;
};
