"""
RETINOVA PDF Report Generator
Generates comprehensive PDF reports for retinal image analysis.
"""

import io
import os
import json
import base64
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from pathlib import Path
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch, cm
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_JUSTIFY
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle,
    PageBreak, HRFlowable
)
from reportlab.graphics.shapes import Drawing, Rect, String
from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.charts.piecharts import Pie
import numpy as np
from PIL import Image as PILImage

# Configuration
PROJECT_ROOT = Path(__file__).parent.parent
OUTPUTS_DIR = PROJECT_ROOT / "outputs"

CLASS_NAMES = {
    0: "No DR",
    1: "Mild NPDR",
    2: "Moderate NPDR",
    3: "Severe NPDR",
    4: "Proliferative DR"
}

class ReportGenerator:
    """Generates PDF reports for RETINOVA predictions."""

    def __init__(self):
        self.styles = getSampleStyleSheet()
        self._setup_styles()

    def _setup_styles(self):
        """Setup custom paragraph styles."""
        self.styles.add(ParagraphStyle(
            name='ReportMainTitle',
            parent=self.styles['Heading1'],
            fontSize=24,
            spaceAfter=30,
            alignment=TA_CENTER,
            textColor=colors.HexColor('#2196F3')
        ))

        self.styles.add(ParagraphStyle(
            name='ReportSectionTitle',
            parent=self.styles['Heading2'],
            fontSize=14,
            spaceBefore=20,
            spaceAfter=10,
            textColor=colors.HexColor('#1976D2'),
            borderPadding=5
        ))

        self.styles.add(ParagraphStyle(
            name='ReportBodyText',
            parent=self.styles['Normal'],
            fontSize=10,
            spaceBefore=6,
            spaceAfter=6,
            alignment=TA_JUSTIFY
        ))

        self.styles.add(ParagraphStyle(
            name='ReportDisclaimer',
            parent=self.styles['Normal'],
            fontSize=9,
            textColor=colors.HexColor('#FF9800'),
            backColor=colors.HexColor('#FFF3E0'),
            borderPadding=10,
            spaceBefore=20,
            spaceAfter=10
        ))

    def generate_report(self, prediction_data, output_path=None):
        """
        Generate a comprehensive PDF report.

        Args:
            prediction_data: Dictionary containing:
                - prediction: dict with class_name, class_id, confidence, scores
                - quality: dict with brightness, contrast, sharpness, rgb_means, etc.
                - histograms: dict with rgb and grayscale histograms
                - image_src: base64 encoded image string
                - model_info: dict with model name and version

        Returns:
            Path to generated PDF file
        """
        if output_path is None:
            output_path = OUTPUTS_DIR / "reports" / f"RETINOVA_Report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"

        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)

        # Create document
        doc = SimpleDocTemplate(
            str(output_path),
            pagesize=A4,
            rightMargin=72,
            leftMargin=72,
            topMargin=72,
            bottomMargin=72
        )

        story = []

        # Title
        story.append(Paragraph("RETINOVA", self.styles['ReportMainTitle']))
        story.append(Paragraph("Diabetic Retinopathy Analysis Report", self.styles['Heading2']))
        story.append(Paragraph(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}", self.styles['Normal']))
        story.append(Spacer(1, 20))
        story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor('#2196F3')))
        story.append(Spacer(1, 20))

        image_src = prediction_data.get("image_src")
        if image_src:
            try:
                payload = image_src.split(",", 1)[1] if "," in image_src else image_src
                image_bytes = base64.b64decode(payload)
                pil_image = PILImage.open(io.BytesIO(image_bytes)).convert("RGB")
                pil_buffer = io.BytesIO()
                pil_image.save(pil_buffer, format="PNG")
                pil_buffer.seek(0)
                story.append(Paragraph("Uploaded Retinal Image", self.styles["ReportSectionTitle"]))
                story.append(Image(pil_buffer, width=4.2*inch, height=3.2*inch, kind="proportional"))
                story.append(Spacer(1, 15))
            except Exception as exc:
                story.append(Paragraph(f"Uploaded image preview unavailable: {exc}", self.styles["Normal"]))

        histograms = prediction_data.get("histograms", {})
        if histograms:
            labels = [str(index * 8) for index in range(32)]
            fig, axes = plt.subplots(1, 2, figsize=(10, 3.5))
            rgb = histograms.get("rgb", {})
            axes[0].plot(labels, rgb.get("red", [0]*32), color="#d32f2f", label="Red")
            axes[0].plot(labels, rgb.get("green", [0]*32), color="#388e3c", label="Green")
            axes[0].plot(labels, rgb.get("blue", [0]*32), color="#1976d2", label="Blue")
            axes[0].set_title("RGB Channel Distribution")
            axes[0].set_xticks(range(0, 32, 4))
            axes[0].legend(fontsize=7)
            axes[1].bar(labels, histograms.get("grayscale", [0]*32), color="#757575")
            axes[1].set_title("Grayscale Histogram")
            axes[1].set_xticks(range(0, 32, 4))
            fig.tight_layout()
            chart_buffer = io.BytesIO()
            fig.savefig(chart_buffer, format="png", dpi=150, bbox_inches="tight")
            plt.close(fig)
            chart_buffer.seek(0)
            story.append(Paragraph("Image Channel Analysis", self.styles["ReportSectionTitle"]))
            story.append(Image(chart_buffer, width=6.3*inch, height=2.2*inch))
            story.append(Spacer(1, 15))

        # Prediction Summary
        story.append(Paragraph("Prediction Summary", self.styles['ReportSectionTitle']))

        pred = prediction_data.get('prediction', {})
        quality = prediction_data.get('quality', {})

        # Create summary table
        summary_data = [
            ['Predicted Severity', pred.get('class_name', 'N/A')],
            ['Class ID', str(pred.get('class_id', 'N/A'))],
            ['Confidence', f"{pred.get('confidence', 0) * 100:.1f}%"],
        ]

        summary_table = Table(summary_data, colWidths=[3*inch, 3*inch])
        summary_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#E3F2FD')),
            ('TEXTCOLOR', (0, 0), (0, -1), colors.HexColor('#1976D2')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 11),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
            ('TOPPADDING', (0, 0), (-1, -1), 12),
            ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#BBDEFB'))
        ]))

        story.append(summary_table)
        story.append(Spacer(1, 20))

        # Class Scores
        story.append(Paragraph("Class Probability Distribution", self.styles['ReportSectionTitle']))

        scores = pred.get('scores', {})
        scores_data = [['Class', 'Score', 'Probability']]

        for class_name, score in scores.items():
            scores_data.append([class_name, f"{score:.4f}", f"{score * 100:.1f}%"])

        scores_table = Table(scores_data, colWidths=[2.5*inch, 1.5*inch, 1.5*inch])
        scores_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2196F3')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('ALIGN', (1, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#E0E0E0')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F5F5F5')])
        ]))

        story.append(scores_table)
        story.append(Spacer(1, 20))
        if scores:
            fig, ax = plt.subplots(figsize=(7, 3.2))
            names = list(scores.keys())
            values = [float(scores[name]) * 100 for name in names]
            ax.barh(names, values, color="#2196F3")
            ax.set_xlim(0, 100)
            ax.set_xlabel("Model output score (%)")
            ax.set_title("Five-Class Prediction Scores")
            fig.tight_layout()
            chart_buffer = io.BytesIO()
            fig.savefig(chart_buffer, format="png", dpi=150, bbox_inches="tight")
            plt.close(fig)
            chart_buffer.seek(0)
            story.append(Image(chart_buffer, width=6.2*inch, height=2.8*inch))
            story.append(Spacer(1, 15))

        # Image Quality Metrics
        story.append(Paragraph("Image Quality Analysis", self.styles['ReportSectionTitle']))

        quality_data = [
            ['Metric', 'Value'],
            ['Brightness', f"{quality.get('brightness', 0):.1f}"],
            ['Contrast', f"{quality.get('contrast', 0):.1f}"],
            ['Sharpness', f"{quality.get('sharpness', 0):.1f}"],
            ['Dimensions', f"{quality.get('dimensions', {}).get('width', 0)} × {quality.get('dimensions', {}).get('height', 0)} px"]
        ]

        quality_table = Table(quality_data, colWidths=[3*inch, 3*inch])
        quality_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#4CAF50')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('ALIGN', (1, 0), (1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#E0E0E0'))
        ]))

        story.append(quality_table)
        story.append(Spacer(1, 10))

        # RGB Means
        rgb_means = quality.get('rgb_means', {})
        story.append(Paragraph("RGB Channel Means:", self.styles['Normal']))
        story.append(Paragraph(
            f"Red: {rgb_means.get('red', 0):.1f} | Green: {rgb_means.get('green', 0):.1f} | Blue: {rgb_means.get('blue', 0):.1f}",
            self.styles['ReportBodyText']
        ))
        story.append(Spacer(1, 20))

        # Regional Brightness Heatmap
        heatmap = quality.get('regional_brightness_heatmap', [])
        if heatmap:
            story.append(Paragraph("Regional Brightness Heatmap (3×3 Grid)", self.styles['ReportSectionTitle']))
            fig, ax = plt.subplots(figsize=(4.5, 3.2))
            heatmap_image = ax.imshow(np.asarray(heatmap, dtype=float), cmap="YlOrBr")
            for row_index, row in enumerate(heatmap):
                for column_index, value in enumerate(row):
                    ax.text(column_index, row_index, f"{float(value):.1f}",
                            ha="center", va="center", color="#20242a")
            ax.set_xticks(range(3), ["Left", "Center", "Right"])
            ax.set_yticks(range(3), ["Top", "Middle", "Bottom"])
            ax.set_title("Mean grayscale brightness (0–255)")
            fig.colorbar(heatmap_image, ax=ax, fraction=0.046, pad=0.04)
            fig.tight_layout()
            heatmap_buffer = io.BytesIO()
            fig.savefig(heatmap_buffer, format="png", dpi=150, bbox_inches="tight")
            plt.close(fig)
            heatmap_buffer.seek(0)
            story.append(Image(heatmap_buffer, width=4.4*inch, height=3.1*inch))
            story.append(Spacer(1, 20))

        # Model Information
        story.append(Paragraph("Model Information", self.styles['ReportSectionTitle']))

        model_info = prediction_data.get('model_info', {})
        model_data = [
            ['Property', 'Value'],
            ['Model Name', model_info.get('name', 'RETINOVA EfficientNet-B0')],
            ['Version', model_info.get('version', '1.0')],
            ['Architecture', 'EfficientNet-B0'],
            ['Training Dataset', 'APTOS 2019 Blindness Detection']
        ]

        # Add evaluation metrics if available
        eval_path = OUTPUTS_DIR / "evaluation" / "test_metrics.json"
        if eval_path.exists():
            with open(eval_path, 'r') as f:
                eval_metrics = json.load(f)

            overall = eval_metrics.get('overall', {})
            model_data.append(['Test Accuracy', f"{overall.get('accuracy', 0) * 100:.1f}%"])
            model_data.extend([
                ['Macro Precision', f"{overall.get('precision_macro', 0):.4f}"],
                ['Macro Recall', f"{overall.get('recall_macro', 0):.4f}"],
                ['Macro F1-Score', f"{overall.get('f1_macro', 0):.4f}"],
                ['Weighted F1-Score', f"{overall.get('f1_weighted', 0):.4f}"],
                ['Quadratic Kappa', f"{overall.get('quadratic_kappa', 0):.4f}"],
                ['Macro ROC-AUC', f"{overall.get('roc_auc_macro', 0):.4f}"],
            ])

            story.append(Paragraph("Held-Out Test Performance by Class", self.styles['ReportSectionTitle']))
            class_rows = [['Class', 'Precision', 'Recall', 'F1', 'N']]
            for class_name, class_metrics in eval_metrics.get("per_class", {}).items():
                class_rows.append([
                    class_name,
                    f"{class_metrics['precision']:.3f}",
                    f"{class_metrics['recall']:.3f}",
                    f"{class_metrics['f1_score']:.3f}",
                    str(class_metrics['support'])
                ])
            class_table = Table(class_rows, colWidths=[2.3*inch, 0.9*inch, 0.8*inch, 0.7*inch, 0.4*inch])
            class_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#607D8B')),
                ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
                ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                ('FONTSIZE', (0, 0), (-1, -1), 8),
                ('ALIGN', (1, 1), (-1, -1), 'CENTER'),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#CFD8DC')),
                ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F5F7F8')]),
            ]))
            story.append(class_table)
            confusion = eval_metrics.get("confusion_matrix", [])
            class_order = ["No DR", "Mild NPDR", "Moderate NPDR", "Severe NPDR", "Proliferative DR"]
            for class_id in (3, 4):
                if class_id >= len(confusion):
                    continue
                row = confusion[class_id]
                mistakes = sorted(
                    (
                        (int(count), class_order[predicted_id])
                        for predicted_id, count in enumerate(row)
                        if predicted_id != class_id and int(count) > 0
                    ),
                    reverse=True
                )[:2]
                mistake_text = ", ".join(f"{name}: {count}" for count, name in mistakes) or "none"
                story.append(Paragraph(
                    f"<b>{class_order[class_id]} error review:</b> "
                    f"{int(row[class_id])}/{sum(row)} correctly classified; most frequent incorrect labels: {mistake_text}.",
                    self.styles["ReportBodyText"]
                ))
            story.append(Spacer(1, 12))

        model_table = Table(model_data, colWidths=[3*inch, 3*inch])
        model_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#607D8B')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#E0E0E0'))
        ]))

        story.append(model_table)
        story.append(Spacer(1, 30))

        # Methodology
        story.append(Paragraph("Methodology", self.styles['ReportSectionTitle']))
        methodology_text = """
        This analysis was performed using RETINOVA, an AI-powered diabetic retinopathy detection system.
        The model is based on EfficientNet-B0 architecture, fine-tuned on the APTOS 2019 Blindness Detection dataset
        for five-class diabetic retinopathy severity classification. The system analyzes retinal fundus images
        and provides severity predictions along with confidence scores.

        The image quality metrics (brightness, contrast, sharpness) are calculated directly from the uploaded
        image and are independent of the model prediction. These metrics can help assess image quality but
        should not be used as diagnostic indicators.
        """
        story.append(Paragraph(methodology_text.strip(), self.styles['ReportBodyText']))
        story.append(Spacer(1, 20))

        # Limitations
        story.append(Paragraph("Limitations", self.styles['ReportSectionTitle']))
        limitations_text = """
        This AI-generated classification is a research prediction, not a confirmed medical diagnosis.
        It is not clinically validated and must not be used for clinical decision-making. Performance may
        not generalize beyond the APTOS dataset; minority-grade test performance was lower than the
        No DR class. Consult a qualified eye-care professional for diagnosis and treatment.
        """
        story.append(Paragraph(limitations_text.strip(), self.styles['ReportBodyText']))
        story.append(Spacer(1, 20))

        # Disclaimer
        disclaimer_text = """
        <b>RESEARCH USE ONLY:</b> This AI-generated prediction is not a substitute for professional medical advice,
        diagnosis, or treatment. The RETINOVA system has not been clinically validated and should only be used
        for research and educational purposes. Never disregard professional medical advice or delay in seeking it
        because of this prediction.
        """
        story.append(Paragraph(disclaimer_text, self.styles['ReportDisclaimer']))

        # Footer
        story.append(Spacer(1, 30))
        story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor('#BDBDBD')))
        story.append(Paragraph(
            f"Generated by RETINOVA v1.0 | EfficientNet-B0 | {datetime.now().strftime('%Y-%m-%d')}",
            ParagraphStyle(
                name='Footer',
                parent=self.styles['Normal'],
                fontSize=8,
                textColor=colors.HexColor('#9E9E9E'),
                alignment=TA_CENTER
            )
        ))

        # Build PDF
        doc.build(story)

        return output_path


def generate_pdf_report(prediction_data, output_path=None):
    """Convenience function to generate a PDF report."""
    generator = ReportGenerator()
    return generator.generate_report(prediction_data, output_path)


if __name__ == "__main__":
    # Test report generation
    test_data = {
        'prediction': {
            'class_name': 'Moderate NPDR',
            'class_id': 2,
            'confidence': 0.75,
            'scores': {
                'No DR': 0.05,
                'Mild NPDR': 0.10,
                'Moderate NPDR': 0.75,
                'Severe NPDR': 0.07,
                'Proliferative DR': 0.03
            }
        },
        'quality': {
            'brightness': 120.5,
            'contrast': 45.2,
            'sharpness': 156.8,
            'rgb_means': {'red': 115.3, 'green': 98.2, 'blue': 87.1},
            'dimensions': {'width': 1024, 'height': 1024},
            'regional_brightness_heatmap': [
                [118.2, 122.5, 119.8],
                [121.3, 125.6, 120.1],
                [117.9, 119.4, 118.7]
            ]
        },
        'model_info': {
            'name': 'RETINOVA EfficientNet-B0',
            'version': '1.0'
        }
    }

    output = generate_pdf_report(test_data)
    print(f"Test report generated: {output}")
