const uploadForm = document.getElementById("uploadForm");
const fileInput = document.getElementById("fileInput");
const progressBox = document.getElementById("progressBox");
const resultBox = document.getElementById("resultBox");
const downloadLink = document.getElementById("downloadLink");
const timerSpan = document.getElementById("timer");

uploadForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const file = fileInput.files[0];

  if (!file) {
    alert("Please choose a Word file first.");
    return;
  }

  const allowed = [".doc", ".docx"];
  const fileName = file.name.toLowerCase();

  if (!allowed.some((ext) => fileName.endsWith(ext))) {
    alert("Only DOC and DOCX files are allowed.");
    return;
  }

  progressBox.classList.remove("hidden");
  resultBox.classList.add("hidden");

  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await fetch("/api/convert", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    progressBox.classList.add("hidden");

    if (!data.success) {
      alert(data.error || "Conversion failed.");
      return;
    }

    resultBox.classList.remove("hidden");
    downloadLink.href = data.downloadUrl;

    startDownloadTimer();
  } catch (error) {
    progressBox.classList.add("hidden");
    alert("Something went wrong.");
    console.error(error);
  }
});

function startDownloadTimer() {
  let seconds = 5;
  timerSpan.textContent = seconds;
  downloadLink.classList.add("disabled");

  const interval = setInterval(() => {
    seconds--;
    timerSpan.textContent = seconds;

    if (seconds <= 0) {
      clearInterval(interval);
      downloadLink.classList.remove("disabled");
      downloadLink.textContent = "Download PDF Now";
    }
  }, 1000);
}
