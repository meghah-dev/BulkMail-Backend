import express from "express";
import cors from "cors";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import mongoose from "mongoose";
import swaggerUi from "swagger-ui-express";
import swaggerJsdoc from "swagger-jsdoc";


dotenv.config();
const app = express();

// ----------------- Middleware -----------------
app.use(cors());
app.use(express.json());

// ----------------- MongoDB Setup -----------------
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => console.error("❌ MongoDB connection error:", err));

// Email log schema
const emailSchema = new mongoose.Schema({
  recipient: String,
  message: String,
  sentAt: { type: Date, default: Date.now }
});

const EmailLog = mongoose.model("EmailLog", emailSchema);

// ----------------- Nodemailer Setup -----------------
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// ----------------- Swagger Setup -----------------
const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Bulk Mail API",
      version: "1.0.0",
      description: "API to send bulk emails and log them in MongoDB"
    },
    servers: [{ url: "http://localhost:5000" }]
  },
  apis: ["./index.js"]
};

const specs = swaggerJsdoc(swaggerOptions);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(specs));

// ----------------- Routes -----------------

/**
 * @swagger
 * /:
 *   get:
 *     summary: Test API
 *     responses:
 *       200:
 *         description: API is running
 */
app.get("/", (req, res) => {
  res.send("🚀 Bulk Mail API is running!");
});

/**
 * @swagger
 * /sendemail:
 *   post:
 *     summary: Send bulk emails
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               msg:
 *                 type: string
 *               emailList:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Emails sent successfully
 *       400:
 *         description: Invalid request body
 *       500:
 *         description: Failed to send emails
 */
app.post("/sendemail", async (req, res) => {
  const { msg, emailList } = req.body;

  if (!msg || !emailList || !Array.isArray(emailList)) {
    return res.status(400).json({ success: false, message: "Invalid request body" });
  }

  try {
    for (let i = 0; i < emailList.length; i++) {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: emailList[i],
        subject: "Bulk Mail - Test",
        text: msg
      });
      console.log(`✅ Email sent to: ${emailList[i]}`);

      // Save email log in MongoDB
      await EmailLog.create({ recipient: emailList[i], message: msg });
    }

    res.status(200).json({ success: true, message: "Emails sent and logged successfully!" });
  } catch (error) {
    console.error("Error sending email:", error);
    res.status(500).json({ success: false, message: "Failed to send emails", error });
  }
});

// ----------------- Start Server -----------------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server started on port ${PORT}...`);
  console.log(`📖 Swagger docs: http://localhost:${PORT}/api-docs`);
});
