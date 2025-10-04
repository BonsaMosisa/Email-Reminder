require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const cron = require("node-cron");
const nodemailer = require("nodemailer");
const expressLayout = require("express-ejs-layouts");
const Remainder = require("./models/reminder");

//Express instance
const app = express();

//Middlewares
app.use(express.urlencoded({ extended: true })); //Use to pass data that comes from html form
app.use(express.json()); //Use pass the json data that comes from the request body

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(expressLayout);
app.set("layout", "layout");

//Connect db
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log(`Connected to mongodb`);
  })
  .catch((error) => {
    console.log(`Error: connecting to mongodb:${error.message}`);
  });

//? Email Transporter SetUp

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

//!Routes----------------------------------------------
//Home Page

app.get("/", (req, res) => {
  res.render("index", { title: "Email Reminder", currentPage: "home" });
});

//About Page

app.get("/about", (req, res) => {
  res.render("about", {
    title: "About - Email Reminder",
    currentPage: "about",
  });
});

//Schedule form Page

app.get("/schedule", (req, res) => {
  res.render("schedule", {
    title: "Schedule  Reminder",
    currentPage: "schedule",
  });
});
//Actual Logic for scheduling of reminder

app.post("/schedule", async (req, res) => {
  try {
    const { email, message, datetime } = req.body;
    const remainder = new Remainder({
      email,
      message,
      scheduledTime: new Date(datetime),
    });
    console.log(remainder);
    await remainder.save();
    res.redirect("/schedule?success=true");
  } catch (error) {
    res.redirect("/schedule?error=true");
  }
});

app.get("/reminders", async (req, res) => {
  try {
    const reminders = await Remainder.find().sort({ scheduledTime: 1 });
    res.render("reminders", {
      title: "",
      currentPage: "reminders",
      reminders,
    });
  } catch (error) {}
});

cron.schedule("* * * * *", async () => {
  try {
    const now = new Date();
    const reminders = await Remainder.find({
      scheduledTime: { $lte: now },
      sent: false,
    });
    for (const reminder of reminders) {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: reminder.email,
        text: reminder.message,
        subject: "Reminder App",
      });
      reminder.sent = true;
      await reminder.save();
    }
  } catch (error) {}
});
//start the server
const PORT = process.env.PORT || 3000;
app.listen(PORT, console.log(`Server is running on port ${PORT}`));
