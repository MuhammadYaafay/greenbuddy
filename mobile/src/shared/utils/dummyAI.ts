export async function simulateDiagnosis(description: string): Promise<string> {
  return new Promise((resolve) => {
    setTimeout(() => {
      const responses = [
        'The plant appears to have signs of underwatering based on the visual analysis. Consider increasing watering frequency.',
        'I detect possible nutrient deficiency. Try applying a balanced fertilizer to help the plant recover.',
        'There are mild signs of pest damage visible. Isolate the plant and treat with a gentle pest control solution.',
        'The plant looks healthy overall. Continue with your current care routine.',
        'I notice some stress indicators. Ensure proper lighting and consistent watering schedule.',
      ];
      resolve(responses[Math.floor(Math.random() * responses.length)]);
    }, 1500);
  });
}

export async function simulateChatResponse(message: string): Promise<string> {
  return new Promise((resolve) => {
    setTimeout(() => {
      const lowerMessage = message.toLowerCase();
      let response = 'That\'s a great question! ';

      if (lowerMessage.includes('water')) {
        response +=
          'Watering frequency depends on the plant type, soil, and environment. Most tropical plants prefer soil that dries slightly between waterings. Always check the soil moisture before watering!';
      } else if (lowerMessage.includes('yellow') || lowerMessage.includes('dying')) {
        response +=
          'Yellow leaves can indicate overwatering, underwatering, or nutrient issues. Check the soil moisture first, then consider if the plant is getting appropriate light.';
      } else if (lowerMessage.includes('fertilize') || lowerMessage.includes('nutrition')) {
        response +=
          'Most plants need fertilizing during their growing season (spring and summer). Use a balanced fertilizer every 2-4 weeks. Always follow package instructions!';
      } else if (lowerMessage.includes('light') || lowerMessage.includes('sun')) {
        response +=
          'Light needs vary by plant. Tropical plants generally prefer bright, indirect light. Direct afternoon sun can sometimes scorch delicate leaves.';
      } else if (lowerMessage.includes('pest') || lowerMessage.includes('bug')) {
        response +=
          'Common plant pests include spider mites and mealybugs. Isolate affected plants and treat with neem oil or insecticidal soap. Increase humidity to deter spider mites.';
      } else {
        response += 'I\'m happy to help! Feel free to share more details about your plant care question.';
      }

      resolve(response);
    }, 800);
  });
}

export async function simulateScanProcessing(): Promise<string[]> {
  const steps = ['Analyzing image...', 'Identifying plant species...', 'Checking health indicators...', 'Generating diagnosis...'];

  return new Promise((resolve) => {
    let currentStep = 0;
    const results: string[] = [];

    const interval = setInterval(() => {
      if (currentStep < steps.length) {
        results.push(steps[currentStep]);
        currentStep++;
      } else {
        clearInterval(interval);
        resolve(results);
      }
    }, 500);
  });
}
