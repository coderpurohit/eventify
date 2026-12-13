import { Outlet } from 'react-router-dom';
import EventImage from '../components/EventImage';
import Logo from '../components/Logo';

/** Split screen for login and registration: form on one side, a photo and short pitch on the other. */
export default function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo size="lg" />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <Outlet />
        </div>
        <p className="text-center text-xs text-ink-faint">© {new Date().getFullYear()} Eventify</p>
      </div>
      <div className="relative hidden lg:block">
        <EventImage
          src="https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1400&q=80"
          alt=""
          category="CONCERT"
          className="absolute inset-0 h-full w-full"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/50 to-canvas/10" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 p-12">
          <p className="max-w-md text-2xl font-semibold leading-snug tracking-tight text-ink">
            The best seats go quickly. Create an account and be ready when your favourite events go on sale.
          </p>
          <p className="mt-3 text-sm text-ink-soft">Concerts · Conferences · Sports · Theatre</p>
        </div>
      </div>
    </div>
  );
}
