import express from "express";
import cors from "cors";
import "dotenv/config";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res)=> {
    res.json({status: "ok", message: "server running"});
});

app.listen(PORT, ()=> {
    console.log(`server running on localhost:${PORT}`);
});
