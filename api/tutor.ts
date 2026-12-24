import express from "express";
import { tutor } from "../server/src/tutor.ts";

// Vercel routes both GET (configuration status) and POST (questions) here.
const app = express();
app.use("/api/tutor", tutor(process.env, fetch, true));
export default app;
