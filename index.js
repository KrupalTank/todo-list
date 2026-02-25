const express = require('express');
const session = require('express-session');
const { MongoClient, ObjectId } = require('mongodb');
const path = require('path');

const app = express();
const PORT = 8080;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.set('view engine', 'ejs');

app.use(session({
  secret: 'todo-secret-key',
  resave: false,
  saveUninitialized: false
}));

// Prevent cache after logout
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  next();
});

// MongoDB connection
const url = 'mongodb://localhost:27017';
const dbName = 'todo_app';
let db, users, tasks;

MongoClient.connect(url).then(client => {
  db = client.db(dbName);
  users = db.collection('USERS');
  tasks = db.collection('TASKS');
  console.log('Connected to MongoDB');
});

function isAuthenticated(req, res, next) {
  if (!req.session.userId) {
    return res.redirect('/login');
  }
  next();
}

app.get('/', (req, res) => res.redirect('/login'));

app.get('/signup', (req, res) => res.render('signup'));
app.post('/signup', async (req, res) => {
  const { email, password, firstName, lastName, mobileNo } = req.body;
  const user = await users.findOne({ email });
  if (user) return res.send('User already exists.');
  await users.insertOne({ email, password, firstName, lastName, mobileNo });
  res.redirect('/login');
});

app.get('/login', (req, res) => res.render('login'));
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await users.findOne({ email, password });
  // if (!user){
  //   return res.send('Invalid credentials.');
  // }

  if (!user){
    // alert("Invalid Credentials.");
    res.redirect('/login');
  }
  else{
    req.session.userId = user._id.toString();
    res.redirect('/dashboard');
  }
});

app.get('/dashboard', isAuthenticated, async (req, res) => {
  const userId = req.session.userId;
  const allTasks = await tasks.find({ userId }).toArray();
  const now = new Date();
  allTasks.forEach(t => {
    t.timelinePassed = new Date(t.date) < now;
  });
  res.render('dashboard', { tasks: allTasks });
});

app.post('/add-task', isAuthenticated, async (req, res) => {
  const { title, description, date } = req.body;
  await tasks.insertOne({
    userId: req.session.userId,
    title,
    description,
    date
  });
  res.redirect('/dashboard');
});

app.post('/update-task', isAuthenticated, async (req, res) => {
  const { taskId, title, description, date } = req.body;
  await tasks.updateOne(
    { _id: new ObjectId(taskId) },
    { $set: { title, description, date } }
  );
  res.redirect('/dashboard');
});

app.post('/delete-task', isAuthenticated, async (req, res) => {
  const { taskId } = req.body;
  await tasks.deleteOne({ _id: new ObjectId(taskId) });
  res.redirect('/dashboard');
});

app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
