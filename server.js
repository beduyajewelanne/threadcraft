const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { promisify } = require("node:util");
const express = require("express");
const session = require("express-session");
const sharp = require("sharp");

const app = express();
const ROOT = __dirname;
const PRIVATE_DIR = process.env.THREADCRAFT_DATA_DIR || path.join(ROOT, ".threadcraft-data");
const UPLOADS_DIR = path.join(PRIVATE_DIR, "uploads");
const USERS_FILE = path.join(PRIVATE_DIR, "users.json");
const PRIVATE_DIR_RELATIVE = path.relative(ROOT, PRIVATE_DIR);
const PRIVATE_DIR_IS_PUBLIC = !path.isAbsolute(PRIVATE_DIR_RELATIVE)
    && PRIVATE_DIR_RELATIVE !== ".."
    && !PRIVATE_DIR_RELATIVE.startsWith(`..${path.sep}`);
const PRIVATE_URL_PREFIX = PRIVATE_DIR_IS_PUBLIC
    ? `/${PRIVATE_DIR_RELATIVE.split(path.sep).join("/")}`
    : null;
const MAX_UPLOAD_SIZE = 2 * 1024 * 1024;
const scrypt = promisify(crypto.scrypt);
const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

if (PRIVATE_DIR_IS_PUBLIC && (!PRIVATE_DIR_RELATIVE || PRIVATE_DIR_RELATIVE === ".")) {
    throw new Error("THREADCRAFT_DATA_DIR must not be the application root.");
}

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

if (process.env.NODE_ENV === "production") {
    if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
        throw new Error("Set SESSION_SECRET to at least 32 characters in production.");
    }
    app.set("trust proxy", 1);
}

app.use(express.json({ limit: "10kb" }));
app.use(session({
    name: "threadcraft.sid",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        maxAge: 8 * 60 * 60 * 1000
    }
}));

function readUsers() {
    try {
        return JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
    } catch (error) {
        if (error.code === "ENOENT") return [];
        throw error;
    }
}

function writeUsers(users) {
    const temporaryFile = `${USERS_FILE}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(users), { flag: "wx" });
    fs.renameSync(temporaryFile, USERS_FILE);
}

async function seedDemoUser() {
    if (process.env.NODE_ENV === "production") return;

    const email = "customer@gmail.com";
    const users = readUsers();
    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = await scrypt("customer1", salt, 64);
    const existingUser = users.find((user) => user.email === email);
    if (existingUser) {
        existingUser.fullname = "Customer";
        existingUser.salt = salt;
        existingUser.passwordHash = passwordHash.toString("hex");
    } else {
        users.push({
            id: crypto.randomUUID(),
            fullname: "Customer",
            email,
            salt,
            passwordHash: passwordHash.toString("hex")
        });
    }
    writeUsers(users);
}

function publicUser(user) {
    return { id: user.id, fullname: user.fullname, email: user.email };
}

function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ error: "Please log in to continue." });
    }
    next();
}

function startSession(req, user, res) {
    req.session.regenerate((error) => {
        if (error) {
            console.error("Could not start user session:", error);
            return res.status(500).json({ error: "Unable to start your session." });
        }
        req.session.user = publicUser(user);
        res.json(publicUser(user));
    });
}

app.post("/api/signup", async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const fullname = typeof body.fullname === "string" ? body.fullname.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!fullname || fullname.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        || password.length < 8 || password.length > 128) {
        return res.status(400).json({ error: "Enter a valid name, email, and password (8 to 128 characters)." });
    }

    try {
        const users = readUsers();
        if (users.some((user) => user.email === email)) {
            return res.status(409).json({ error: "This email is already registered." });
        }

        const salt = crypto.randomBytes(16).toString("hex");
        const passwordHash = await scrypt(password, salt, 64);
        const latestUsers = readUsers();
        if (latestUsers.some((entry) => entry.email === email)) {
            return res.status(409).json({ error: "This email is already registered." });
        }
        const user = {
            id: crypto.randomUUID(),
            fullname,
            email,
            salt,
            passwordHash: passwordHash.toString("hex")
        };
        latestUsers.push(user);
        writeUsers(latestUsers);
        startSession(req, user, res);
    } catch (error) {
        console.error("Could not create account:", error);
        res.status(500).json({ error: "Unable to create your account right now." });
    }
});

app.post("/api/login", async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    try {
        const user = readUsers().find((entry) => entry.email === email);
        if (!user || !password || password.length > 128) {
            return res.status(401).json({ error: "Invalid email or password." });
        }

        const passwordHash = await scrypt(password, user.salt, 64);
        const savedHash = Buffer.from(user.passwordHash, "hex");
        if (savedHash.length !== passwordHash.length
            || !crypto.timingSafeEqual(passwordHash, savedHash)) {
            return res.status(401).json({ error: "Invalid email or password." });
        }

        startSession(req, user, res);
    } catch (error) {
        console.error("Could not log in:", error);
        res.status(500).json({ error: "Unable to log in right now." });
    }
});

app.get("/api/me", (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ error: "Please log in to continue." });
    }
    res.json(req.session.user);
});

app.post("/api/logout", requireLogin, (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error("Could not end user session:", error);
            return res.status(500).json({ error: "Unable to log out right now." });
        }
        res.clearCookie("threadcraft.sid", { httpOnly: true, sameSite: "strict" });
        res.sendStatus(204);
    });
});

const multer = require("multer");
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_SIZE, files: 1 }
});

app.post("/api/images", requireLogin, (req, res, next) => {
    upload.single("picture")(req, res, (error) => {
        if (error) {
            if (error.code === "LIMIT_FILE_SIZE") {
                return res.status(413).json({ error: "File is too large. Maximum size is 2 MB." });
            }
            if (error instanceof multer.MulterError) {
                return res.status(400).json({ error: "Unable to read the selected image." });
            }
            return next(error);
        }
        next();
    });
}, async (req, res) => {
    if (!req.file || req.file.size === 0) {
        return res.status(400).json({ error: "The selected file is empty." });
    }

    try {
        const image = sharp(req.file.buffer, { limitInputPixels: 40000000, failOn: "error" });
        let metadata;
        try {
            metadata = await image.metadata();
        } catch {
            return res.status(400).json({
                error: "This image file is empty or corrupted. Please choose a valid JPG or PNG image."
            });
        }
        const formats = {
            jpeg: { extensions: [".jpg", ".jpeg"], mimeType: "image/jpeg", extension: ".jpg" },
            png: { extensions: [".png"], mimeType: "image/png", extension: ".png" }
        };
        const detectedFormat = formats[metadata.format];
        const extension = path.extname(req.file.originalname).toLowerCase();
        if (!detectedFormat || !detectedFormat.extensions.includes(extension)
            || req.file.mimetype !== detectedFormat.mimeType || (metadata.pages || 1) !== 1) {
            return res.status(415).json({ error: "Only JPG and PNG files are allowed." });
        }

        let output;
        let info;
        try {
            ({ data: output, info } = await image
                .rotate()
                .resize({ width: 1500, height: 1500, fit: "inside", withoutEnlargement: true })
                .toFormat(metadata.format)
                .toBuffer({ resolveWithObject: true }));
        } catch {
            return res.status(400).json({
                error: "This image file is empty or corrupted. Please choose a valid JPG or PNG image."
            });
        }

        if (output.length > MAX_UPLOAD_SIZE) {
            return res.status(413).json({ error: "File is too large. Maximum size is 2 MB." });
        }

        const id = crypto.randomUUID();
        const userDirectory = path.join(UPLOADS_DIR, req.session.user.id);
        try {
            fs.mkdirSync(userDirectory, { recursive: true });
            fs.writeFileSync(path.join(userDirectory, `${id}${detectedFormat.extension}`), output, { flag: "wx" });
        } catch (error) {
            console.error("Could not save uploaded image:", error);
            return res.status(500).json({ error: "Unable to save your image right now." });
        }

        res.status(201).json({ id, url: `/api/images/${id}`, width: info.width, height: info.height });
    } catch (error) {
        console.error("Could not process image upload:", error);
        res.status(500).json({ error: "Unable to save your image right now." });
    }
});

app.get("/api/images/:id", requireLogin, (req, res) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id)) {
        return res.sendStatus(404);
    }

    const userDirectory = path.join(UPLOADS_DIR, req.session.user.id);
    const jpgPath = path.join(userDirectory, `${req.params.id}.jpg`);
    const pngPath = path.join(userDirectory, `${req.params.id}.png`);
    const imagePath = fs.existsSync(jpgPath) ? jpgPath : (fs.existsSync(pngPath) ? pngPath : null);
    if (!imagePath) return res.sendStatus(404);

    res.set("X-Content-Type-Options", "nosniff");
    res.set("Cache-Control", "private, no-store");
    res.type(imagePath.endsWith(".jpg") ? "image/jpeg" : "image/png");
    res.sendFile(imagePath, { dotfiles: "allow" }, (error) => {
        if (!error) return;
        if (error.statusCode === 404) return res.sendStatus(404);
        console.error("Could not serve uploaded image:", error);
        if (!res.headersSent) res.status(500).json({ error: "Unable to load this image right now." });
    });
});

app.use((req, res, next) => {
    if (!PRIVATE_URL_PREFIX) return next();

    let requestPath;
    try {
        requestPath = decodeURIComponent(req.path).replace(/\\/g, "/");
    } catch {
        return res.sendStatus(400);
    }

    const normalizedPath = path.posix.normalize(requestPath).toLowerCase();
    const privatePrefix = path.posix.normalize(PRIVATE_URL_PREFIX).toLowerCase();
    if (normalizedPath === privatePrefix || normalizedPath.startsWith(`${privatePrefix}/`)) {
        return res.sendStatus(404);
    }
    next();
});

app.use(express.static(ROOT, { dotfiles: "deny", extensions: false }));

app.use((error, req, res, next) => {
    console.error("Request failed:", error);
    if (res.headersSent) return next(error);
    res.status(500).json({ error: "An unexpected server error occurred." });
});

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "localhost";

async function startServer() {
    await seedDemoUser();
    app.listen(port, host, () => {
        console.log(`ThreadCraft is running at http://${host}:${port}`);
        if (!process.env.SESSION_SECRET) {
            console.warn("SESSION_SECRET is unset; sessions will expire when the server restarts.");
        }
    });
}

startServer().catch((error) => {
    console.error("Could not start ThreadCraft:", error);
    process.exitCode = 1;
});
