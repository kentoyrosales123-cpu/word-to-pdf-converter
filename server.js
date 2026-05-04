require("dotenv").config();

const express = require("express");
const multer = require("multer");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { exec } = require("child_process");

const { v4: uuidv4 } = require("uuid");

const app = express();

const PORT = process.env.PORT || 3000;
const CLIENT_URL = process.env.CLIENT_URL || `http://localhost:${PORT}`;

const uploadDir = path.join(__dirname, "uploads");
const convertedDir = path.join(__dirname, "converted");

if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
if (!fs.existsSync(convertedDir)) fs.mkdirSync(convertedDir);

app.use(cors());
app.use(express.static("public"));
app.use("/converted", express.static(convertedDir));

// Important: webhook needs raw body
app.post(
  "/stripe-webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const sig = req.headers["stripe-signature"];

    try {
      const event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET,
      );

      if (event.type === "checkout.session.completed") {
        const session = event.data.object;
        console.log("Premium subscription paid:", session.customer_email);
      }

      if (event.type === "customer.subscription.deleted") {
        console.log("Subscription cancelled.");
      }

      res.json({ received: true });
    } catch (err) {
      console.error("Webhook error:", err.message);
      res.status(400).send(`Webhook Error: ${err.message}`);
    }
  },
);

app.use(express.json());

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueName = `${uuidv4()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // free limit: 10MB
  },
  fileFilter: function (req, file, cb) {
    const allowed = [".doc", ".docx"];
    const ext = path.extname(file.originalname).toLowerCase();

    if (!allowed.includes(ext)) {
      return cb(new Error("Only .doc and .docx files are allowed."));
    }

    cb(null, true);
  },
});

app.post("/api/convert", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded." });
    }

    const inputPath = req.file.path;

    const sofficePath = process.env.SOFFICE_PATH || "libreoffice";

    const command = `${sofficePath} --headless --convert-to pdf --outdir "${convertedDir}" "${inputPath}"`;
    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.error("Conversion error:", error);
        console.error(stderr);
        return res.status(500).json({
          error: "Conversion failed. Make sure LibreOffice is installed.",
        });
      }

      const originalName = path.parse(req.file.filename).name;
      const outputFile = `${originalName}.pdf`;
      const outputPath = path.join(convertedDir, outputFile);

      if (!fs.existsSync(outputPath)) {
        return res.status(500).json({
          error: "PDF was not created.",
        });
      }

      res.json({
        success: true,
        downloadUrl: `/converted/${outputFile}`,
      });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error." });
  }
});

app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "Converter backend running." });
});

app.listen(PORT, () => {
  console.log(`Server running on ${CLIENT_URL}`);
});
