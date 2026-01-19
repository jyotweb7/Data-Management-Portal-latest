"use client";
import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";

export default function OtpPage() {
    const { signInWithOtp, verifyOtp, user } = useAuth();
    const router = useRouter();

    const [step, setStep] = useState<"EMAIL" | "OTP">("EMAIL");
    const [email, setEmail] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [otp, setOtp] = useState(["", "", "", "", "", ""]);
    const [otpTimer, setOtpTimer] = useState(300); // 5 min for valid code
    const [resendTimer, setResendTimer] = useState(60); // 60s for resend
    const [isLoading, setIsLoading] = useState(false);

    // Redirect if already logged in
    useEffect(() => {
        if (user) {
            router.push('/');
        }
    }, [user, router]);

    const validateEmail = (email: string) => {
        return String(email)
            .toLowerCase()
            .match(
                /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|.(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
            );
    };

    const handleSendOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        if (validateEmail(email)) {
            setIsLoading(true);
            try {
                const { error } = await signInWithOtp(email);
                if (error) {
                    setError(error.message);
                } else {
                    setStep("OTP");
                    setOtpTimer(300);
                    setResendTimer(60);
                    setSuccessMessage("OTP sent successfully!");
                    setTimeout(() => setSuccessMessage(null), 5000);
                }
            } catch (err: unknown) {
                setError(err instanceof Error ? err.message : "Failed to send OTP");
            } finally {
                setIsLoading(false);
            }
        } else {
            setError("Please enter a valid email address.");
        }
    };

    const handleVerifyOtp = async () => {
        const token = otp.join("");
        if (token.length !== 6) {
            setError("Please enter a complete 6-digit code.");
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            const { error } = await verifyOtp(email, token);
            if (error) {
                setError(error.message);
            } else {
                setSuccessMessage("Verification successful! Redirecting...");
                setTimeout(() => {
                    router.push("/"); // Changed from /resolve-access to /
                }, 1000);
            }
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to verify OTP");
        } finally {
            setIsLoading(false);
        }
    };

    const handleResendOtp = async () => {
        if (!email || resendTimer > 0) return;
        setIsLoading(true);
        setError(null);
        try {
            const { error } = await signInWithOtp(email);
            if (error) {
                setError(error.message);
            } else {
                setOtpTimer(300);
                setResendTimer(60);
                setSuccessMessage("OTP resent successfully!");
                setTimeout(() => setSuccessMessage(null), 5000);
            }
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Failed to resend OTP");
        } finally {
            setIsLoading(false);
        }
    };


    const handleOtpChange = (index: number, value: string) => {
        if (isNaN(Number(value))) return;
        const newOtp = [...otp];
        // Take the last character entered to allow overwriting
        newOtp[index] = value.substring(value.length - 1);
        setOtp(newOtp);

        if (value && index < 5) {
            const nextInput = document.getElementById(`otp-${index + 1}`);
            nextInput?.focus();
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            const prevInput = document.getElementById(`otp-${index - 1}`);
            prevInput?.focus();
        }
    }

    const handlePaste = (e: React.ClipboardEvent) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6).split('');

        if (pastedData.length === 0) return;

        const newOtp = [...otp];
        pastedData.forEach((value, i) => {
            if (i < 6) newOtp[i] = value;
        });
        setOtp(newOtp);

        // Focus the last filled input
        const lastIndex = Math.min(pastedData.length - 1, 5);
        document.getElementById(`otp-${lastIndex}`)?.focus();
    };

    useEffect(() => {
        let timerId: NodeJS.Timeout;
        if (step === "OTP") {
            timerId = setInterval(() => {
                setOtpTimer((prev) => (prev > 0 ? prev - 1 : 0));
                setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
            }, 1000);
        }
        return () => clearInterval(timerId);
    }, [step]);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    };

    return (
        <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 font-[family-name:var(--font-geist-sans)] bg-gray-50/50">
            <div className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] w-full max-w-md md:max-w-lg lg:max-w-xl p-6 sm:p-8 md:p-12 border border-gray-100/50">

                {/* Header */}
                <div className="text-center mb-8">
                    <h1 className="text-2xl sm:text-3xl font-serif font-bold mb-3 tracking-tight text-[#1a1a1a]">
                        Email Verification
                    </h1>
                    <p className="text-gray-500 text-sm leading-relaxed max-w-[420px] mx-auto">
                        Please enter your email address and the 6-digit code sent to your inbox.
                    </p>
                </div>

                {/* Form Container */}
                <div className="space-y-6">

                    {/* Email Section */}
                    {/* Using div instead of form to prevent implicit submit when pressing enter in OTP fields if desired, but form is semantic */}
                    <form className="space-y-2" onSubmit={handleSendOtp}>
                        <label className="text-sm font-semibold text-[#1a1a1a] block">
                            Email Address
                        </label>
                        <div className="relative">
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="name@example.com"
                                className={`w-full h-12 sm:h-14 rounded-xl border-gray-200 bg-white text-[#1a1a1a] font-medium shadow-none focus:border-orange-400 focus:ring-4 focus:ring-orange-50 transition-all duration-200 px-4 ${error && step === 'EMAIL' ? 'border border-red-500' : 'border border-gray-50'}`}
                            />
                        </div>

                        {error && step === 'EMAIL' && (
                            <p className="text-red-500 text-sm mt-2 animate-in fade-in slide-in-from-top-1">
                                {error}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading || step === 'OTP'} // Disable if OTP step is active to prevent resubmit by accident
                            className={`w-full py-3 sm:py-3.5 px-4 bg-[#FFF9F2] hover:bg-[#FFF4E6] text-[#FF8A00] font-semibold rounded-xl transition-colors duration-200 flex items-center justify-center gap-2 mt-4 disabled:opacity-70 disabled:cursor-not-allowed ${step === 'OTP' ? 'hidden' : ''}`}
                        >
                            {isLoading ? 'Sending...' : 'Send OTP Code'}
                        </button>
                    </form>

                    {/* OTP Section Transition */}
                    <div className={`space-y-6 transition-all duration-500 overflow-hidden ${step === 'OTP' ? 'max-h-[500px] opacity-100 ease-in-out' : 'max-h-0 opacity-0'}`}>
                        <div className="border-t border-gray-100 my-6"></div>

                        {/* OTP Inputs */}
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <label className="text-sm font-semibold text-[#1a1a1a]">
                                    Enter Verification Code
                                </label>
                                <span className="text-gray-400 text-xs font-medium">
                                    {formatTime(otpTimer)} remaining
                                </span>
                            </div>

                            <div className="flex gap-2 sm:gap-3 justify-center">
                                {otp.map((digit, index) => (
                                    <input
                                        key={index}
                                        id={`otp-${index}`}
                                        type="text"
                                        value={digit}
                                        onChange={(e) => handleOtpChange(index, e.target.value)}
                                        onKeyDown={(e) => handleKeyDown(index, e)}
                                        onPaste={handlePaste}
                                        className={`w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 flex-1 text-center text-xl sm:text-2xl font-bold rounded-xl border-2 outline-none transition-all duration-200 
                      ${digit
                                                ? 'bg-whitesmoke border-[#FF9F29] text-[#FF9F29]'
                                                : 'bg-white border-orange-200 text-gray-800 focus:border-orange-400 focus:ring-4 focus:ring-orange-50'
                                            }`}
                                    />
                                ))}
                            </div>
                        </div>

                        {error && step === 'OTP' && (
                            <p className="text-red-500 text-sm animate-in fade-in slide-in-from-top-1 text-center">
                                {error}
                            </p>
                        )}

                        {/* Verify Button */}
                        <button
                            onClick={handleVerifyOtp}
                            disabled={otp.some(d => !d) || isLoading}
                            className="w-full py-3 sm:py-3.5 px-4 bg-[#FF7A00] hover:bg-[#E66E00] disabled:opacity-50 disabled:hover:bg-[#FF7A00] text-white font-bold rounded-xl shadow-[0_4px_14px_0_rgba(255,122,0,0.39)] transition-all duration-200 transform active:scale-[0.98] disabled:cursor-not-allowed"
                        >
                            {isLoading ? 'Verifying...' : 'Verify OTP'}
                        </button>

                        <div className="text-center">
                            <p className="text-sm text-gray-500 font-medium">
                                Didn&apos;t receive code?{" "}
                                <button
                                    onClick={handleResendOtp}
                                    type="button"
                                    className="text-[#FF7A00] hover:text-[#E66E00] font-semibold transition-colors disable d:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                                    disabled={isLoading || resendTimer > 0}
                                >
                                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend'}
                                </button>
                            </p>
                        </div>

                        {/* Success Message */}
                        {successMessage && (
                            <div className="bg-[#ECFDF5] text-[#059669] py-3 sm:py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 font-medium animate-in fade-in slide-in-from-bottom-2">
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" /><path d="m9 12 2 2 4-4" /></svg>
                                {successMessage}
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </div>
    );
}
