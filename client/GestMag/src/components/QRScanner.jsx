import React, { useEffect } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';

const QRScanner = ({ onScanSuccess }) => {
    useEffect(() => {
        const scanner = new Html5QrcodeScanner(
            "reader",
            { 
                fps: 15, 
                qrbox: { width: 250, height: 250 },
                aspectRatio: 1.0
            },
            false
        );

        scanner.render(
            (decodedText) => {
                onScanSuccess(decodedText);
            },
            (err) => {
                // Silently handle errors or log if needed
            }
        );

        return () => {
            scanner.clear().catch(error => console.error("Scanner clear error:", error));
        };
    }, [onScanSuccess]);

    return (
        <div className="modern-scanner-wrapper">
            <div id="reader"></div>
            <div className="scanner-overlay">
                <div className="scanner-corner top-left"></div>
                <div className="scanner-corner top-right"></div>
                <div className="scanner-corner bottom-left"></div>
                <div className="scanner-corner bottom-right"></div>
                <div className="scanner-line"></div>
            </div>
        </div>
    );
};

export default QRScanner;
