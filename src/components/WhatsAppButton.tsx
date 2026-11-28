export default function WhatsAppButton() {
  return (
    <a
      href="https://wa.me/923441334472"
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 right-6 z-50 group flex items-center gap-3"
      aria-label="Chat on WhatsApp"
    >
      <span className="hidden group-hover:block bg-white text-gray-800 text-sm font-semibold px-4 py-2 rounded-xl shadow-lg whitespace-nowrap border border-gray-100 animate-fade-in">
        Chat on WhatsApp
      </span>
      <div className="w-14 h-14 bg-[#25D366] hover:bg-[#20BA5A] rounded-full flex items-center justify-center shadow-xl hover:shadow-2xl transition-all duration-300 hover:scale-110">
        <svg viewBox="0 0 32 32" width="30" height="30" fill="white" xmlns="http://www.w3.org/2000/svg">
          <path d="M16.003 2.667C8.639 2.667 2.667 8.639 2.667 16.003c0 2.356.633 4.664 1.836 6.697L2.667 29.333l6.828-1.792a13.28 13.28 0 0 0 6.508 1.706c7.364 0 13.33-5.972 13.33-13.336 0-7.364-5.966-13.244-13.33-13.244zm0 24.361a11.04 11.04 0 0 1-5.636-1.545l-.404-.24-4.053 1.063 1.08-3.948-.264-.407a11.04 11.04 0 0 1-1.703-5.948c0-6.097 4.963-11.06 11.06-11.06 6.097 0 11.052 4.963 11.052 11.06-.008 6.097-4.963 11.025-11.132 11.025zm6.07-8.27c-.332-.166-1.96-.967-2.264-1.077-.305-.11-.526-.166-.748.166-.22.332-.858 1.077-1.052 1.297-.194.22-.388.249-.72.083-.332-.166-1.4-.516-2.668-1.648-.986-.879-1.652-1.964-1.845-2.296-.194-.332-.021-.511.145-.677.15-.15.332-.387.498-.582.166-.194.221-.332.332-.554.11-.221.055-.415-.027-.582-.083-.166-.748-1.8-1.025-2.464-.27-.648-.548-.56-.748-.57-.194-.008-.415-.01-.636-.01-.221 0-.582.083-.887.415-.305.332-1.163 1.136-1.163 2.77 0 1.634 1.19 3.214 1.356 3.435.166.22 2.343 3.578 5.678 5.018.794.342 1.413.547 1.896.7.797.254 1.522.218 2.095.132.639-.095 1.96-.8 2.237-1.572.277-.77.277-1.43.194-1.572-.083-.14-.305-.22-.636-.387z"/>
        </svg>
      </div>
    </a>
  )
}
