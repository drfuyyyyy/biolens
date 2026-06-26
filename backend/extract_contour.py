import cv2
import numpy as np
import json
import sys

img = cv2.imread(r"C:\Users\petit\Downloads\ex.png")
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
_, thresh = cv2.threshold(gray, 128, 255, cv2.THRESH_BINARY_INV)
kernel = np.ones((5,5), np.uint8)
thresh = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)
contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
contour = max(contours, key=cv2.contourArea)
epsilon = 0.003 * cv2.arcLength(contour, True)
approx = cv2.approxPolyDP(contour, epsilon, True)
h, w = img.shape[:2]
points = []
for pt in approx:
    x = round(pt[0][0] / w, 4)
    y = round(1.0 - pt[0][1] / h, 4)
    points.append([x, y])
print(json.dumps(points))
