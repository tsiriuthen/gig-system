export default function Home() {
  return (
    <main className="flex flex-1 flex-col">
      <div className="navbar bg-base-100 shadow-sm">
        <span className="btn btn-ghost text-xl">Gig System</span>
      </div>
      <div className="hero flex-1 bg-base-200">
        <div className="hero-content text-center">
          <div className="max-w-md">
            <h1 className="text-5xl font-bold">Gig System</h1>
            <p className="py-6">Next.js + daisyUI frontend, Django REST backend.</p>
            <button className="btn btn-primary">Get started</button>
          </div>
        </div>
      </div>
    </main>
  );
}
