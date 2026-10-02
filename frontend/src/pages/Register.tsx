import { useState } from "react";

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleRegister = () => {
    if (!name || !email || !password) {
      alert("Please fill all fields");
      return;
    }

    alert("Registration successful!");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 text-white">
      <div className="w-full max-w-md">

        <div className="mb-8 text-center">
          <a href="/" className="text-3xl font-bold">
            AICOE<span className="text-blue-500">.</span>
          </a>

          <h1 className="mt-6 text-3xl font-bold">
            Create Your Account
          </h1>

          <p className="mt-2 text-slate-400">
            Join your Campus Connect community
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-xl">

          <label className="mb-2 block text-sm font-medium text-slate-300">
            Full Name
          </label>

          <input
            type="text"
            placeholder="Enter your full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mb-5 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
          />

          <label className="mb-2 block text-sm font-medium text-slate-300">
            Email
          </label>

          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mb-5 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
          />

          <label className="mb-2 block text-sm font-medium text-slate-300">
            Password
          </label>

          <input
            type="password"
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mb-6 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-blue-500"
          />

          <button
            onClick={handleRegister}
            className="w-full rounded-lg bg-blue-600 p-3 font-semibold transition hover:bg-blue-700"
          >
            Create Account
          </button>

          <p className="mt-5 text-center text-sm text-slate-400">
            Already have an account?{" "}
            <a
              href="/login"
              className="font-medium text-blue-500 hover:text-blue-400"
            >
              Login
            </a>
          </p>

        </div>

        <div className="mt-6 text-center">
          <a
            href="/"
            className="text-sm text-slate-500 hover:text-white"
          >
            ← Back to Home
          </a>
        </div>

      </div>
    </div>
  );
}

export default Register;