import { Link } from 'react-router';
import { MapPin, Phone, Mail, Clock } from 'lucide-react';

export function Footer() {
  return (
    <footer className="hidden border-t border-green-100 bg-[#f8fdf9] sm:block">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <h3 className="text-lg font-black text-gray-900">Karixpress</h3>
            <p className="mt-3 text-sm leading-6 text-gray-600">
              Fresh vegetables and fruits delivered to your doorstep in 10 minutes. Farm-fresh quality, every single day.
            </p>
            <div className="mt-4 flex items-center gap-2 text-sm text-gray-600">
              <Clock size={14} className="text-[#22c55e]" />
              <span>Delivery: 8 AM – 10 PM</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-gray-900">Quick Links</h4>
            <ul className="mt-4 space-y-3">
              <li>
                <Link to="/" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">Home</Link>
              </li>
              <li>
                <Link to="/categories" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">Categories</Link>
              </li>
              <li>
                <Link to="/orders" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">My Orders</Link>
              </li>
              <li>
                <Link to="/profile" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">My Account</Link>
              </li>
              <li>
                <Link to="/wishlist" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">Wishlist</Link>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-gray-900">Categories</h4>
            <ul className="mt-4 space-y-3">
              <li>
                <Link to="/?category=Leafy+Greens" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">Leafy Greens</Link>
              </li>
              <li>
                <Link to="/?category=Root+Vegetables" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">Root Vegetables</Link>
              </li>
              <li>
                <Link to="/?category=Exotic+Veggies" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">Exotic Veggies</Link>
              </li>
              <li>
                <Link to="/?category=Fresh+Fruits" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">Fresh Fruits</Link>
              </li>
              <li>
                <Link to="/?category=Organic" className="text-sm text-gray-600 transition-colors hover:text-[#22c55e]">Organic</Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-gray-900">Contact Us</h4>
            <ul className="mt-4 space-y-3">
              <li className="flex items-center gap-2 text-sm text-gray-600">
                <Phone size={14} className="text-[#22c55e]" />
                +91 98765 43210
              </li>
              <li className="flex items-center gap-2 text-sm text-gray-600">
                <Mail size={14} className="text-[#22c55e]" />
                hello@karixpress.app
              </li>
              <li className="flex items-start gap-2 text-sm text-gray-600">
                <MapPin size={14} className="mt-0.5 text-[#22c55e]" />
                <span>Bangalore, Karnataka, India</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-green-100 pt-6 text-center text-sm text-gray-500">
          <p>© {new Date().getFullYear()} Karixpress. All rights reserved. Made with 💚 for fresh food lovers.</p>
        </div>
      </div>
    </footer>
  );
}
